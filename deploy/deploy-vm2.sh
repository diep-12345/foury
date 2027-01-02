#!/usr/bin/env sh
set -eu

handle_signal() {
    signal=$1
    echo "VM2 deployment interrupted by $signal" >&2
    exit 128
}

trap 'handle_signal INT' INT
trap 'handle_signal TERM' TERM

DEPLOY_DIR=${DEPLOY_DIR:?DEPLOY_DIR is required}
IMAGE_PREFIX=${IMAGE_PREFIX:?IMAGE_PREFIX is required}
IMAGE_TAG=${IMAGE_TAG:?IMAGE_TAG is required}
DEPLOYMENT_ID=${DEPLOYMENT_ID:?DEPLOYMENT_ID is required}
GHCR_USERNAME=${GHCR_USERNAME:?GHCR_USERNAME is required}
GHCR_TOKEN=${GHCR_TOKEN:?GHCR_TOKEN is required}

cd "$DEPLOY_DIR"

COMPOSE_FILE="src/backend/docker-compose.azure.yml"
STATE_DIR="${DEPLOY_DIR}/deploy"
DEPLOYMENT_STATE="${STATE_DIR}/.vm2.deployment-id"
LOCK_DIR="${DEPLOY_DIR}/.vm2-deploy.lock"

LOCKED=0
DEPLOYMENT_IN_PROGRESS=0
PREVIOUS_IMAGE_ID=""
PREVIOUS_CONFIG_IMAGE=""

rollback() {
    status=$?
    trap - EXIT INT TERM

    if [ "$LOCKED" -eq 1 ] && [ "$DEPLOYMENT_IN_PROGRESS" -eq 1 ]; then
        echo "Attempting VM2 backend rollback..." >&2

        ROLLBACK_OK=0

        if [ -n "$PREVIOUS_IMAGE_ID" ] &&
           [ -n "$PREVIOUS_CONFIG_IMAGE" ]; then

            if docker image inspect "$PREVIOUS_IMAGE_ID" >/dev/null 2>&1; then
                if docker image tag "$PREVIOUS_IMAGE_ID" "$PREVIOUS_CONFIG_IMAGE"; then
                    export BACKEND_IMAGE="$PREVIOUS_CONFIG_IMAGE"
                    export IMAGE_PREFIX IMAGE_TAG

                    if docker compose -f "$COMPOSE_FILE" up -d --pull never --no-build backend; then
                        for attempt in 1 2 3 4 5 6; do
                            if curl -fsS --max-time 5 http://172.16.0.5:8000/health/db >/dev/null 2>&1; then
                                ROLLBACK_IMAGE_ID=$(docker inspect --format '{{.Image}}' foury-backend 2>/dev/null || true)

                                if [ "$ROLLBACK_IMAGE_ID" = "$PREVIOUS_IMAGE_ID" ]; then
                                    ROLLBACK_OK=1
                                    break
                                fi
                            fi

                            sleep 10
                        done
                    fi
                fi
            fi
        fi

        if [ "$ROLLBACK_OK" -eq 1 ]; then
            echo "VM2 rollback completed; deployment remains FAILED" >&2
        else
            echo "CRITICAL: VM2 rollback failed; manual investigation required" >&2
            status=1
        fi
    fi

    if [ "$LOCKED" -eq 1 ]; then
        rmdir "$LOCK_DIR" 2>/dev/null || true
    fi

    exit "$status"
}

trap rollback EXIT

mkdir -p "$STATE_DIR"

if ! mkdir "$LOCK_DIR" 2>/dev/null; then
    echo "Another VM2 deployment is in progress" >&2
    exit 1
fi
LOCKED=1

case "$DEPLOYMENT_ID" in
    ''|*[!0-9]*)
        echo "Invalid deployment ID" >&2
        exit 1
        ;;
esac

if [ -f "$DEPLOYMENT_STATE" ]; then
    LAST_DEPLOYMENT_ID=$(cat "$DEPLOYMENT_STATE")

    case "$LAST_DEPLOYMENT_ID" in
        ''|*[!0-9]*)
            echo "Invalid VM2 deployment state" >&2
            exit 1
            ;;
    esac

    if [ "$DEPLOYMENT_ID" -lt "$LAST_DEPLOYMENT_ID" ]; then
        echo "Refusing older deployment ID" >&2
        exit 1
    fi
fi

printf '%s' "$GHCR_TOKEN" |
    docker login ghcr.io -u "$GHCR_USERNAME" --password-stdin

CURRENT_CONTAINER_ID=$(docker inspect --format '{{.Id}}' foury-backend 2>/dev/null || true)

if [ -z "$CURRENT_CONTAINER_ID" ]; then
    echo "No existing foury-backend container; refusing deployment without rollback target" >&2
    exit 1
fi

PREVIOUS_IMAGE_ID=$(docker inspect --format '{{.Image}}' foury-backend)
PREVIOUS_CONFIG_IMAGE=$(docker inspect --format '{{.Config.Image}}' foury-backend)

if [ -z "$PREVIOUS_IMAGE_ID" ] || [ -z "$PREVIOUS_CONFIG_IMAGE" ]; then
    echo "Previous image metadata is incomplete" >&2
    exit 1
fi

if ! docker image inspect "$PREVIOUS_IMAGE_ID" >/dev/null 2>&1; then
    echo "Previous Docker image is unavailable locally; refusing deployment" >&2
    exit 1
fi

DEPLOYMENT_IN_PROGRESS=1

BACKEND_IMAGE="ghcr.io/${IMAGE_PREFIX}/backend:${IMAGE_TAG}"
export BACKEND_IMAGE IMAGE_PREFIX IMAGE_TAG

if ! docker compose -f "$COMPOSE_FILE" pull backend; then
    echo "Backend image pull failed" >&2
    exit 1
fi

if ! docker compose -f "$COMPOSE_FILE" up -d --pull never --no-build backend; then
    echo "Backend container start failed" >&2
    exit 1
fi

for attempt in 1 2 3 4 5 6; do
    if curl -fsS --max-time 5 http://172.16.0.5:8000/health/db >/dev/null 2>&1; then
        RUNNING_CONFIG_IMAGE=$(docker inspect --format '{{.Config.Image}}' foury-backend 2>/dev/null || true)
        RUNNING_IMAGE_ID=$(docker inspect --format '{{.Image}}' foury-backend 2>/dev/null || true)
        EXPECTED_IMAGE_ID=$(docker image inspect "$BACKEND_IMAGE" --format '{{.Id}}')

        if [ "$RUNNING_CONFIG_IMAGE" != "$BACKEND_IMAGE" ] ||
           [ "$RUNNING_IMAGE_ID" != "$EXPECTED_IMAGE_ID" ]; then
            echo "Backend container is not running expected image: $BACKEND_IMAGE" >&2
            exit 1
        fi

        printf '%s\n' "$DEPLOYMENT_ID" > "${DEPLOYMENT_STATE}.tmp"
        mv "${DEPLOYMENT_STATE}.tmp" "$DEPLOYMENT_STATE"

        DEPLOYMENT_IN_PROGRESS=0
        trap - EXIT INT TERM

        if [ "$LOCKED" -eq 1 ]; then
            rmdir "$LOCK_DIR" 2>/dev/null || true
        fi

        echo "VM2 deployment successful"
        exit 0
    fi

    sleep 10
done

echo "Backend healthcheck failed after deployment" >&2
exit 1

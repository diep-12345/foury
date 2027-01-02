#!/usr/bin/env bash
set -Eeuo pipefail

DEPLOY_DIR=${DEPLOY_DIR:?DEPLOY_DIR is required}
IMAGE_TAG=${IMAGE_TAG:?IMAGE_TAG is required}
DEPLOYMENT_ID=${DEPLOYMENT_ID:?DEPLOYMENT_ID is required}

WEB_ROOT=${WEB_ROOT:-/var/www/foury}
RELEASES_DIR=${RELEASES_DIR:-/var/www/foury-releases}
ARTIFACT=${ARTIFACT:-${DEPLOY_DIR}/foury-front-${IMAGE_TAG}.tar.gz}
CHECKSUM=${CHECKSUM:-${ARTIFACT}.sha256}
HEALTH_URL=${HEALTH_URL:-https://foury.me/}
HELPER=${HELPER:-/usr/local/bin/foury-web-helper}
NEXT_PATH="${WEB_ROOT}.next"
STATE_PATH="${RELEASES_DIR}/deployment-id"

RELEASE_DIR="${RELEASES_DIR}/${IMAGE_TAG}"
STAGING_DIR=""
DEPLOYMENT_LOCKED=0
SWITCH_ATTEMPTED=0
DEPLOYMENT_SUCCEEDED=0
ROLLBACK_ATTEMPTED=0

log() {
    printf '[VM1] %s\n' "$*"
}

health_check() {
    local attempt
    for attempt in 1 2 3 4 5 6; do
        if curl -fsS --max-time 10 "$HEALTH_URL" >/dev/null 2>&1; then
            return 0
        fi
        sleep 10
    done
    return 1
}

rollback() {
    local current_target
    ROLLBACK_ATTEMPTED=1

    log "Attempting rollback"

    if [[ -L "$WEB_ROOT" ]]; then
        current_target=$(readlink -f "$WEB_ROOT" || true)

        if [[ "$current_target" == "$RELEASE_DIR" ]]; then
            if [[ -e "$NEXT_PATH" ]]; then
                sudo "$HELPER" exchange "$WEB_ROOT" "$NEXT_PATH" || {
                    log "ERROR: rollback exchange failed"
                    return 1
                }
            else
                log "ERROR: rollback target is missing"
                return 1
            fi
        fi
    fi

    if health_check; then
        log "Previous website is responding"
        return 0
    fi

    log "ERROR: previous website health check failed"
    return 1
}

cleanup() {
    local original_status=$?
    trap - EXIT INT TERM
    set +e

    if [[ "$SWITCH_ATTEMPTED" -eq 1 &&
          "$DEPLOYMENT_SUCCEEDED" -eq 0 &&
          "$ROLLBACK_ATTEMPTED" -eq 0 ]]; then
        rollback
    fi

    if [[ "$DEPLOYMENT_LOCKED" -eq 1 ]]; then
        sudo rmdir /var/lock/foury-web-deploy 2>/dev/null
    fi

    if [[ -n "$STAGING_DIR" && -d "$STAGING_DIR" ]]; then
        rm -rf -- "$STAGING_DIR"
    fi

    exit "$original_status"
}

trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

[[ "$IMAGE_TAG" =~ ^[0-9a-f]{40}$ ]] || {
    log "Invalid image tag; expected a 40-character commit SHA"
    exit 1
}

[[ "$DEPLOYMENT_ID" =~ ^[0-9]+$ ]] || {
    log "Invalid deployment ID"
    exit 1
}

[[ -x "$HELPER" ]] || {
    log "Helper is missing or not executable: $HELPER"
    exit 1
}

[[ -d "$DEPLOY_DIR" ]] || {
    log "Deployment directory does not exist"
    exit 1
}

cd "$DEPLOY_DIR"

if ! sudo mkdir /var/lock/foury-web-deploy 2>/dev/null; then
    log "Another VM1 deployment is in progress"
    exit 1
fi
DEPLOYMENT_LOCKED=1

sudo mkdir -p "$RELEASES_DIR"

if [[ -f "$STATE_PATH" ]]; then
    LAST_DEPLOYMENT_ID=$(cat "$STATE_PATH")
    [[ "$LAST_DEPLOYMENT_ID" =~ ^[0-9]+$ ]] || {
        log "Invalid saved deployment state"
        exit 1
    }

    if (( DEPLOYMENT_ID < LAST_DEPLOYMENT_ID )); then
        log "Refusing older deployment ID $DEPLOYMENT_ID; current is $LAST_DEPLOYMENT_ID"
        exit 1
    fi
fi

[[ -f "$ARTIFACT" && -f "$CHECKSUM" ]] || {
    log "Frontend artifact or checksum is missing"
    exit 1
}

(
    cd "$(dirname "$ARTIFACT")"
    sha256sum -c "$(basename "$CHECKSUM")"
)

if [[ -L "$WEB_ROOT" ]] &&
   [[ "$(readlink -f "$WEB_ROOT")" == "$RELEASE_DIR" ]]; then
    log "This release is already active"
    sudo "$HELPER" write-state "$DEPLOYMENT_ID"
    DEPLOYMENT_SUCCEEDED=1
    exit 0
fi

STAGING_DIR=$(mktemp -d "${DEPLOY_DIR}/.vm1-staging.XXXXXX")
cp "$ARTIFACT" "$STAGING_DIR/frontend.tar.gz"

(
    cd "$STAGING_DIR"
    sha256sum -c <(printf '%s  %s\n' \
        "$(awk '{print $1}' "$CHECKSUM")" frontend.tar.gz)
)

mkdir "$STAGING_DIR/site"
tar -xzf "$STAGING_DIR/frontend.tar.gz" -C "$STAGING_DIR/site"

[[ -s "$STAGING_DIR/site/index.html" ]] || {
    log "Frontend artifact does not contain a valid index.html"
    exit 1
}

if [[ -e "$RELEASE_DIR" ]]; then
    if [[ -L "$WEB_ROOT" ]] &&
       [[ "$(readlink -f "$WEB_ROOT")" == "$RELEASE_DIR" ]]; then
        log "Refusing to replace active release"
        exit 1
    fi

    sudo "$HELPER" cleanup-release "$RELEASE_DIR"
fi

sudo mkdir -p "$RELEASES_DIR"
sudo mkdir "$RELEASE_DIR"
sudo cp -a "$STAGING_DIR/site/." "$RELEASE_DIR/"
sudo chown -R azureuser:www-data "$RELEASE_DIR"
sudo find "$RELEASE_DIR" -type d -exec chmod 755 {} \;
sudo find "$RELEASE_DIR" -type f -exec chmod 644 {} \;

sudo "$HELPER" prepare-next "$RELEASE_DIR"

# Set before exchange so interruption immediately after the atomic
# exchange still triggers rollback from the EXIT trap.
SWITCH_ATTEMPTED=1

sudo "$HELPER" exchange "$WEB_ROOT" "$NEXT_PATH"

[[ -L "$WEB_ROOT" ]] || {
    log "Web root did not become a release symlink"
    exit 1
}

[[ "$(readlink -f "$WEB_ROOT")" == "$RELEASE_DIR" ]] || {
    log "Active release does not match requested release"
    exit 1
}

sudo nginx -t

health_check || {
    log "New frontend health check failed"
    exit 1
}

sudo "$HELPER" write-state "$DEPLOYMENT_ID"

DEPLOYMENT_SUCCEEDED=1
log "Frontend deployment succeeded"

# Finalize the old path only after the new website is healthy.
# On first deployment, this preserves the original website as
# /var/www/foury-initial-backup.
sudo "$HELPER" finalize-next || {
    log "WARNING: deployment succeeded but old path finalization failed"
}

exit 0

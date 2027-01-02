#!/usr/bin/env python3
import ctypes
import os
import shutil
import sys
import tempfile

WEB_ROOT = "/var/www/foury"
NEXT_PATH = "/var/www/foury.next"
RELEASES_ROOT = "/var/www/foury-releases"
INITIAL_BACKUP = "/var/www/foury-initial-backup"
STATE_PATH = "/var/www/foury-releases/deployment-id"

AT_FDCWD = -100
RENAME_EXCHANGE = 2


def norm(path):
    return os.path.abspath(path)


def is_release_path(path):
    path = norm(path)
    return (
        os.path.dirname(path) == RELEASES_ROOT
        and os.path.basename(path) not in ("", ".", "..")
    )


def active_release():
    if os.path.islink(WEB_ROOT):
        return os.path.realpath(WEB_ROOT)
    return None


def atomic_exchange(left, right):
    libc = ctypes.CDLL(None, use_errno=True)
    renameat2 = libc.renameat2
    renameat2.argtypes = [
        ctypes.c_int, ctypes.c_char_p,
        ctypes.c_int, ctypes.c_char_p,
        ctypes.c_uint,
    ]
    renameat2.restype = ctypes.c_int

    result = renameat2(
        AT_FDCWD, os.fsencode(left),
        AT_FDCWD, os.fsencode(right),
        RENAME_EXCHANGE,
    )
    if result != 0:
        error = ctypes.get_errno()
        raise OSError(error, os.strerror(error))


def prepare_next(release):
    release = norm(release)

    if not is_release_path(release):
        raise ValueError("Release must be directly inside releases directory")
    if os.path.islink(release) or not os.path.isdir(release):
        raise ValueError("Release must be an existing real directory")

    if os.path.lexists(NEXT_PATH):
        if not os.path.islink(NEXT_PATH):
            raise RuntimeError(
                "Refusing to replace a real directory at next path"
            )

        target = os.path.realpath(NEXT_PATH)
        if not is_release_path(target):
            raise RuntimeError("Existing next symlink points outside releases")

        if target == active_release():
            raise RuntimeError("Refusing to remove active release symlink")

        os.unlink(NEXT_PATH)

    os.symlink(release, NEXT_PATH)


def exchange(left, right):
    left = norm(left)
    right = norm(right)

    if left != WEB_ROOT or right != NEXT_PATH:
        raise ValueError("Only /var/www/foury and /var/www/foury.next may be exchanged")

    if not os.path.lexists(WEB_ROOT) or not os.path.lexists(NEXT_PATH):
        raise FileNotFoundError("Both exchange paths must exist")

    if os.path.islink(NEXT_PATH):
        target = os.path.realpath(NEXT_PATH)
        if not is_release_path(target):
            raise RuntimeError("Next symlink points outside releases")

    atomic_exchange(WEB_ROOT, NEXT_PATH)


def finalize_next():
    if not os.path.lexists(NEXT_PATH):
        return

    if os.path.islink(NEXT_PATH):
        target = os.path.realpath(NEXT_PATH)
        if not is_release_path(target):
            raise RuntimeError("Next symlink points outside releases")
        if target == active_release():
            raise RuntimeError("Next path unexpectedly points to active release")
        os.unlink(NEXT_PATH)
        return

    if not os.path.isdir(NEXT_PATH):
        raise RuntimeError("Unexpected file at next path")

    if os.path.lexists(INITIAL_BACKUP):
        raise RuntimeError("Initial backup already exists; refusing to overwrite")

    os.rename(NEXT_PATH, INITIAL_BACKUP)


def cleanup_next():
    if not os.path.lexists(NEXT_PATH):
        return

    if not os.path.islink(NEXT_PATH):
        raise RuntimeError("Refusing to delete a real directory at next path")

    target = os.path.realpath(NEXT_PATH)
    if not is_release_path(target):
        raise RuntimeError("Next symlink points outside releases")
    if target == active_release():
        raise RuntimeError("Refusing to remove active release")

    os.unlink(NEXT_PATH)


def cleanup_release(path):
    path = norm(path)

    if not is_release_path(path):
        raise ValueError("Invalid release path")
    if path == active_release():
        raise RuntimeError("Refusing to delete active release")

    if os.path.islink(NEXT_PATH):
        if os.path.realpath(NEXT_PATH) == path:
            raise RuntimeError("Release is still referenced by next symlink")

    if os.path.lexists(path):
        if os.path.islink(path):
            os.unlink(path)
        elif os.path.isdir(path):
            shutil.rmtree(path)
        else:
            os.unlink(path)


def write_state(value):
    if not value.isdigit():
        raise ValueError("Deployment ID must be numeric")

    os.makedirs(RELEASES_ROOT, exist_ok=True)

    fd, temp_path = tempfile.mkstemp(
        prefix=".deployment-id-",
        dir=RELEASES_ROOT,
        text=True,
    )
    os.fchmod(fd, 0o644)

    try:
        with os.fdopen(fd, "w", encoding="utf-8") as file:
            file.write(value + "\n")
            file.flush()
            os.fsync(file.fileno())

        os.replace(temp_path, STATE_PATH)

        dir_fd = os.open(RELEASES_ROOT, os.O_RDONLY)
        try:
            os.fsync(dir_fd)
        finally:
            os.close(dir_fd)
    finally:
        if os.path.exists(temp_path):
            os.unlink(temp_path)


def main():
    if len(sys.argv) < 2:
        raise ValueError("Missing command")

    command = sys.argv[1]

    if command == "prepare-next" and len(sys.argv) == 3:
        prepare_next(sys.argv[2])
    elif command == "exchange" and len(sys.argv) == 4:
        exchange(sys.argv[2], sys.argv[3])
    elif command == "finalize-next" and len(sys.argv) == 2:
        finalize_next()
    elif command == "cleanup-next" and len(sys.argv) == 2:
        cleanup_next()
    elif command == "cleanup-release" and len(sys.argv) == 3:
        cleanup_release(sys.argv[2])
    elif command == "write-state" and len(sys.argv) == 3:
        write_state(sys.argv[2])
    else:
        raise ValueError("Invalid command or arguments")


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        print(f"foury-web-helper: {error}", file=sys.stderr)
        sys.exit(1)

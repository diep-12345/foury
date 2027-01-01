
$ErrorActionPreference = "Stop"

# Đặt thư mục làm việc về thư mục gốc của dự án
$ProjectRoot = Split-Path -Parent $PSScriptRoot
Set-Location $ProjectRoot

# 1. Đọc tệp .env
$envFile = Join-Path $ProjectRoot ".env"

if (!(Test-Path $envFile)) {
    throw "Missing .env file. Copy .env.example to .env first."
}

Get-Content $envFile | ForEach-Object {
    $line = $_.Trim()

    if ($line -match '^([^#][^=]*)=(.*)$') {
        $key = $matches[1].Trim()
        $value = $matches[2].Trim().Trim('"').Trim("'")
        [Environment]::SetEnvironmentVariable(
            $key, $value, "Process"
        )
    }
}

# 2. Kiểm tra các biến môi trường cần thiết
$required = @(
    "DB_HOST",
    "DB_PORT",
    "DB_USER",
    "DB_PASSWORD",
    "DB_NAME"
)

foreach ($key in $required) {
    if ([string]::IsNullOrWhiteSpace(
        [Environment]::GetEnvironmentVariable($key)
    )) {
        throw "Missing environment variable: $key"
    }
}

# 3. Tìm đường dẫn đến psql.exe
$psqlCommand = Get-Command psql -ErrorAction SilentlyContinue

$psql = $null

if ($psqlCommand) {
    $psql = $psqlCommand.Source
}
else {
    $regPaths = @(
        "HKLM:\SOFTWARE\PostgreSQL\Installations\*",
        "HKLM:\SOFTWARE\WOW6432Node\PostgreSQL\Installations\*"
    )

    foreach ($regPath in $regPaths) {
        $baseDir = Get-ItemProperty -Path $regPath -Name "Base Directory" -ErrorAction SilentlyContinue |
            Select-Object -ExpandProperty "Base Directory" -First 1

        if ($baseDir) {
            $candidate = Join-Path $baseDir "bin\psql.exe"
            if (Test-Path $candidate) {
                $psql = $candidate
                break
            }
        }
    }
}

if (!$psql) {
    throw @"
Cannot find psql.exe.
Please install PostgreSQL client tools or add psql to PATH.
"@
}

Write-Host "Using PostgreSQL: $psql" -ForegroundColor Cyan

# 4. Đặt biến môi trường PGPASSWORD để psql không yêu cầu nhập mật khẩu
$env:PGPASSWORD = $env:DB_PASSWORD

# 5. Chạy các file SQL theo thứ tự
$sqlFiles = @(
    "01_schema/V1_init_schema.sql",
    "02_migrations/V2_alter_schema.sql",
    "02_migrations/V3_alter_schema.sql",
    "02_migrations/V4_alter_schema.sql",
    "02_migrations/V5_alter_schema.sql",
    "02_migrations/V6_alter_schema.sql",
    "04_queries/05_indexes_v1.sql",
    "04_queries/05_indexes_v2.sql",
    "04_queries/05_indexes_v3.sql",
    "04_queries/05_indexes_v4.sql",
    "04_queries/05_indexes_v6.sql",
    "04_queries/01_views.sql"
)

try {
    & $psql `
        -h $env:DB_HOST `
        -p $env:DB_PORT `
        -U $env:DB_USER `
        -d $env:DB_NAME `
        -v ON_ERROR_STOP=1 `
        -c "SELECT current_database();"

    if ($LASTEXITCODE -ne 0) {
        throw "Cannot connect to PostgreSQL."
    }

    # Chạy từng file SQL
    foreach ($file in $sqlFiles) {
        $env:PGCLIENTENCODING = "UTF8"
        $fullPath = Join-Path $ProjectRoot $file
        if (!(Test-Path $fullPath)) {
            throw "SQL file not found: $file"
        }

        Write-Host "`nRunning: $file" -ForegroundColor Cyan

        & $psql `
            -h $env:DB_HOST `
            -p $env:DB_PORT `
            -U $env:DB_USER `
            -d $env:DB_NAME `
            --set=client_encoding=UTF8 `
            -v ON_ERROR_STOP=1 `
            -f $fullPath

        if ($LASTEXITCODE -ne 0) {
            throw "Migration failed: $file"
        }

        Write-Host "SUCCESS: $file" -ForegroundColor Green
    }

    Write-Host "`nAll SQL files executed successfully!" `
        -ForegroundColor Green
}
finally {
    Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
}

cd C:\Users\bro\resto\resto

$file = "app\api\rider\route.ts"
$content = Get-Content $file -Raw

# 1. Fix the Delivery[] cast
$content = $content.Replace(
    ') as unknown as Delivery[];',
    ') as unknown as Delivery[];'
)

# 2. Fix the path_m/distance_m cast
$content = $content.Replace(
    ') as unknown as { path_m: number; distance_m: number }[];',
    ') as unknown as { path_m: number; distance_m: number }[];'
)

$utf8 = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText("$PWD\$file", $content, $utf8)
Write-Host "Ã¢Å“â€¦ Fixed array casts in rider/route.ts" -ForegroundColor Green
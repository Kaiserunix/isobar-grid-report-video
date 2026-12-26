$ErrorActionPreference = "Stop"
Add-Type -AssemblyName Microsoft.VisualBasic
for ($attempt = 0; $attempt -le 20; $attempt++) {
    $free = [Microsoft.VisualBasic.Devices.ComputerInfo]::new().AvailablePhysicalMemory
    $used = @(nvidia-smi --query-gpu=memory.used --format=csv,noheader,nounits)
    if ($LASTEXITCODE -ne 0 -or !$used.Count) { throw "No GPU memory reading" }
    $peak = ($used | ForEach-Object { [int]$_ } | Measure-Object -Maximum).Maximum
    Write-Output ("{0} check={1} freeBytes={2} usedVRAM_MiB={3}" -f (Get-Date -Format o),$attempt,$free,$peak)
    if ($free -ge 12GB -and $peak -lt (13.5 * 1024)) { exit 0 }
    if ($attempt -lt 20) { Start-Sleep -Seconds 60 }
}
throw "Insufficient memory after 20 retries"

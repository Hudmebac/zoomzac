# Signs one file with the code-signing certificate in CSC_LINK.
#
#   CSC_LINK           path to a .pfx file, or the .pfx encoded as base64
#   CSC_KEY_PASSWORD   the .pfx password (may be empty)
#
# With CSC_LINK unset it prints that signing is off and exits 0, so an
# unsigned build works the same way.

param([Parameter(Mandatory = $true)][string]$File)

$ErrorActionPreference = 'Stop'

$link = $env:CSC_LINK
if ([String]::IsNullOrWhiteSpace($link)) {
    Write-Output "Code signing: OFF - CSC_LINK is not set; $(Split-Path $File -Leaf) stays unsigned."
    exit 0
}

$password = $env:CSC_KEY_PASSWORD
if ($null -eq $password) { $password = '' }

$temp = $null
try {
    if (Test-Path -LiteralPath $link) {
        $pfx = (Resolve-Path -LiteralPath $link).Path
        $where = $pfx
    }
    else {
        try {
            $bytes = [Convert]::FromBase64String(($link -replace '\s', ''))
        }
        catch {
            throw 'CSC_LINK is neither an existing .pfx file nor base64 text of a .pfx.'
        }
        $temp = Join-Path $env:TEMP ('zoomzac-codesign-' + [Guid]::NewGuid().ToString('N') + '.pfx')
        [IO.File]::WriteAllBytes($temp, $bytes)
        $pfx = $temp
        $where = 'base64 secret'
    }

    if (-not (Test-Path -LiteralPath $pfx)) {
        throw "CSC_LINK file not found: $pfx"
    }

    Write-Output "Code signing: ON - certificate from $where"
    $cert = New-Object System.Security.Cryptography.X509Certificates.X509Certificate2($pfx, $password)
    try {
        if (-not $cert.HasPrivateKey) { throw 'The certificate has no private key.' }
        $sig = Set-AuthenticodeSignature -FilePath $File -Certificate $cert -HashAlgorithm SHA256 -TimestampServer 'http://timestamp.digicert.com' -Force
        # UnknownError means the file was signed but Windows does not trust the
        # issuer yet, as with a test certificate. Any other status is a failure.
        if ($sig.Status -ne 'Valid' -and $sig.Status -ne 'UnknownError') {
            throw "Signing $File failed: $($sig.Status) - $($sig.StatusMessage)"
        }
        if ($sig.Status -eq 'UnknownError') {
            Write-Output "  note: signature is present but the issuer is not trusted on this PC (normal for a test certificate)."
        }
        Write-Output "  signed $(Split-Path $File -Leaf): status=$($sig.Status) signer=$($cert.Subject)"
    }
    finally {
        $cert.Reset()
    }
}
finally {
    if ($temp -and (Test-Path -LiteralPath $temp)) { Remove-Item -LiteralPath $temp -Force }
}

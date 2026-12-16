"""Local Windows generic credential, bound to the current OS user. No file fallback."""
from __future__ import annotations

import ctypes as c
from ctypes import wintypes as w
import json
import sys


class _Credential(c.Structure):
    _fields_ = [
        ("Flags", w.DWORD), ("Type", w.DWORD), ("TargetName", w.LPWSTR),
        ("Comment", w.LPWSTR), ("LastWritten", w.FILETIME),
        ("CredentialBlobSize", w.DWORD), ("CredentialBlob", c.c_void_p),
        ("Persist", w.DWORD), ("AttributeCount", w.DWORD),
        ("Attributes", c.c_void_p), ("TargetAlias", w.LPWSTR), ("UserName", w.LPWSTR),
    ]


class WindowsVault:
    target = "TradeVision/MarketData/Dhan/v1"

    def _api(self):
        if sys.platform != "win32":
            raise OSError("Windows Credential Manager required")
        api = c.WinDLL("Advapi32", use_last_error=True)
        api.CredReadW.argtypes = [w.LPCWSTR, w.DWORD, w.DWORD, c.POINTER(c.POINTER(_Credential))]
        api.CredWriteW.argtypes = [c.POINTER(_Credential), w.DWORD]
        api.CredDeleteW.argtypes = [w.LPCWSTR, w.DWORD, w.DWORD]
        api.CredFree.argtypes = [c.c_void_p]
        api.CredFree.restype = None
        return api

    def read(self):
        api = self._api()
        ptr = c.POINTER(_Credential)()
        if not api.CredReadW(self.target, 1, 0, c.byref(ptr)):
            if c.get_last_error() == 1168:
                return None
            raise OSError("Could not open Windows credential")
        try:
            item = ptr.contents
            return json.loads(c.string_at(item.CredentialBlob, item.CredentialBlobSize))
        finally:
            api.CredFree(ptr)

    def write(self, record):
        api = self._api()
        raw = json.dumps(record, separators=(",", ":")).encode()
        if not raw or len(raw) > 2560:
            raise OSError("Credential too large")
        buf = c.create_string_buffer(raw)
        try:
            item = _Credential(Type=1, TargetName=self.target, UserName="Trade Vision",
                               Persist=2, CredentialBlobSize=len(raw),
                               CredentialBlob=c.addressof(buf))
            if not api.CredWriteW(c.byref(item), 0):
                raise OSError("Windows credential write failed")
        finally:
            c.memset(buf, 0, c.sizeof(buf))

    def remove(self):
        api = self._api()
        if not api.CredDeleteW(self.target, 1, 0) and c.get_last_error() != 1168:
            raise OSError("Windows credential removal failed")

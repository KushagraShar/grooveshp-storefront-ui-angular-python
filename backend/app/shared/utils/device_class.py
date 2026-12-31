"""User-Agent -> device class, by Cloudflare's published rules verbatim and in its order (mobile, tablet, desktop).

The markup varies by this class, so every page cache is keyed on it. `CF-Device-Type` is deliberately not trusted: a
client could send its own and have a mobile render cached under the desktop key.
https://developers.cloudflare.com/automatic-platform-optimization/reference/cache-device-type/
"""

import re
from typing import Final, Literal

DeviceClass = Literal["mobile", "tablet", "desktop"]

SSR_WIDTH_BY_DEVICE_CLASS: Final[dict[DeviceClass, int]] = {"mobile": 375, "tablet": 810, "desktop": 1280}

_CLOUDFLARE_MOBILE = re.compile(
    r"(?:phone|windows\s+phone|ipod|blackberry|(?:android|bb\d+|meego|silk|googlebot) .+? mobile|palm|windows\s+ce"
    r"|opera mini|avantgo|mobilesafari|docomo|kaios)",
    re.IGNORECASE,
)
_CLOUDFLARE_TABLET = re.compile(r"(?:ipad|playbook|(?:android|bb\d+|meego|silk)(?! .+? mobile))", re.IGNORECASE)


def device_class_from_user_agent(user_agent: str) -> DeviceClass:
    if _CLOUDFLARE_MOBILE.search(user_agent):
        return "mobile"
    if _CLOUDFLARE_TABLET.search(user_agent):
        return "tablet"
    return "desktop"

"""Patch the generated Xcode project for manual Ad Hoc signing in CI."""

from __future__ import annotations

import pathlib
import re
import sys


def main() -> None:
    if len(sys.argv) != 4:
        raise SystemExit("usage: configure_ios_signing.py BUNDLE_ID TEAM_ID PROFILE_NAME")

    bundle_id, team_id, profile_name = sys.argv[1:]
    project = pathlib.Path("ios/Runner.xcodeproj/project.pbxproj")
    text = project.read_text(encoding="utf-8")

    text = re.sub(
        r"(PRODUCT_BUNDLE_IDENTIFIER = )[^;]+;",
        lambda m: m.group(1) + bundle_id + ";",
        text,
    )
    text = re.sub(
        r"(CODE_SIGN_STYLE = )[^;]+;",
        lambda m: m.group(1) + "Manual;",
        text,
    )
    text = re.sub(
        r"(DEVELOPMENT_TEAM = )[^;]+;",
        lambda m: m.group(1) + team_id + ";",
        text,
    )

    def patch_build_settings(match: re.Match[str]) -> str:
        block = match.group(0)
        profile_line = f'PROVISIONING_PROFILE_SPECIFIER = "{profile_name}";'
        if "PROVISIONING_PROFILE_SPECIFIER" in block:
            return re.sub(
                r"(PROVISIONING_PROFILE_SPECIFIER = )[^;]+;",
                lambda m: m.group(1) + f'"{profile_name}";',
                block,
            )
        return block.replace("buildSettings = {", f"buildSettings = {{\n\t\t\t\t{profile_line}")

    text = re.sub(r"buildSettings = \{.*?\n\s*\};", patch_build_settings, text, flags=re.DOTALL)
    project.write_text(text, encoding="utf-8")
    print(f"Configured signing: bundle={bundle_id} team={team_id} profile={profile_name}")


if __name__ == "__main__":
    main()

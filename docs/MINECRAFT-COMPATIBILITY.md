# Minecraft compatibility

## Intended compatibility

NapThe targets the Spigot API 1.8.8 baseline and Java 8 bytecode so that one plugin artifact can be used across a wide range of legacy and modern server versions.

- Intended minimum: Spigot/Paper 1.8.8.
- Newer Spigot/Paper versions: expected to work where the Bukkit APIs used by the plugin remain binary-compatible.
- Folia and non-Bukkit server implementations are not currently supported.
- The project does not claim that every Minecraft version has been tested. Compatibility must be verified against actual server builds before calling a version officially supported.

The plugin descriptor deliberately omits `api-version` so older Bukkit servers can load it. This does not guarantee compatibility with every server release.

## Build and release

- Pushes and pull requests run the backend syntax check and Maven plugin build.
- Pushing a Git tag matching `v*` triggers the release workflow.
- The workflow builds the plugin and creates a GitHub Release with the JAR attached.
- Example tag format: `v2.0.0-beta.1`.

Do not create a stable release tag until the build and representative server tests pass.

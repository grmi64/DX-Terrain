# DX Terrain

Explore the horizon around an amateur radio station on Windows and macOS. Compare antenna heights, aim the map by true bearing and inspect the terrain along a path. The profile follows the map radius by default. Auto range centers attention on the limiting ridge. Export all 2,880 bearings as CSV in metric or imperial units.

**[Windows and macOS downloads](https://github.com/grmi64/DX-Terrain/releases)** · [Builds](https://github.com/grmi64/DX-Terrain/actions)

## Set up your station

1. Zoom in on the antenna base in [Google Maps](https://maps.google.com) on a computer. Satellite view helps identify the mast.
2. Right-click the location. Click the latitude and longitude at the top of the menu to copy them.
3. Paste both numbers into Station setup. Latitude comes first. Use decimal points and a negative sign for south or west. For example, San Francisco is near `37.7749, -122.4194`.
4. Verify the Maidenhead grid and hemispheres, add an optional station label, then click **Build terrain**. Set your antenna height above ground once the map appears.

The initial download requires internet. The last successful site opens offline. The app requests regional [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) from AWS. Tile identifiers reveal the approximate area. The station name and coordinates are stored locally. Forget station clears the saved entry and keeps the regional tile cache.

## Model

A spherical Earth model samples 60 km in each direction at 0.125° bearing intervals. Optional 4/3 Earth mode approximates refraction. Source resolution varies. Angles estimate the geometric horizon only. Elevations below sea level are clamped to zero. Latitude coverage is ±84.5° subject to tile availability. See the in-app elevation credits and [data attribution](https://github.com/tilezen/joerd/blob/master/docs/attribution.md).

## Development

The HTML, CSS, terrain model, sampling, charting and station setup are shared. The two small native hosts supply storage, network access and file dialogs. Build from the repository root using Python 3 and Node 22.

    python build.py
    node test.cjs

* macOS with Xcode command line tools — run `bash mac.command` to build a universal app.
* Windows x64 with .NET 10 SDK — run `dotnet publish windows/DXTerrain.csproj -c Release -r win-x64 --self-contained true -o publish`. Launch publish/DXTerrain.exe. Compile windows/setup.iss with Inno Setup 6 for the per-user installer.

The generated HTML requires a native host. Do not open it directly in a browser. CI tests both platforms. To publish, update the version fields, workflow release marker and tag, and RELEASE.md. Push a commit with the matching marker (currently `[release 0.5.4]`) to main. Only the signing job requests OIDC access. It uses AZURE_CLIENT_ID, AZURE_TENANT_ID, AZURE_SUBSCRIPTION_ID, SIGNING_ACCOUNT and SIGNING_PROFILE repository variables. Publication requires a verified publisher and timestamp, matching installed binaries and a passing installed self-test. Local Inno builds are unsigned. See [release notes](RELEASE.md).

## License and attribution

Gregory Miller (NY6C) releases the original DX Terrain source files and build scripts in this repository, including the [v0.5.3 source](https://github.com/grmi64/DX-Terrain/tree/v0.5.3), under the [DX Terrain Public License 1.0](LICENSE.md). Third-party materials, terrain data, artwork, icons and logos remain subject to their own terms.

Commercial and closed-source products may incorporate DX Terrain. When distributing covered code, provide the corresponding covered source, including modifications, under this license. Independently written files may remain proprietary. See sections 3 and 4 for the full requirements, including hosted services and products without a graphical interface.

Display this acknowledgment in the About window or an accessible Credits section.

> Terrain analysis powered by DX Terrain
>
> Developed by Gregory Miller, NY6C
>
> https://dxcaliber.com

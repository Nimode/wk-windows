fn main() {
    // Listing the app's own commands makes Tauri check them against the
    // capabilities: only the local web app may call them (local-web.json).
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(
        tauri_build::AppManifest::new().commands(&[
            "auto_type",
            "cancel_auto_type",
            "open_external_url",
        ]),
    ))
    .expect("failed to run the Tauri build script");
}
fn main() {
    // The App Store build has no updater, so it uses permissions without it.
    let capabilities = if std::env::var_os("CARGO_FEATURE_APPSTORE").is_some() {
        "./capabilities-appstore/*.json"
    } else {
        "./capabilities/*.json"
    };
    tauri_build::try_build(tauri_build::Attributes::new().capabilities_path_pattern(capabilities))
        .expect("tauri build script failed")
}

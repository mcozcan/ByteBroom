fn main() {
    // The store builds have no updater, so they use permissions without it.
    let capabilities = if std::env::var_os("CARGO_FEATURE_APPSTORE").is_some() {
        "./capabilities-appstore/*.json"
    } else if std::env::var_os("CARGO_FEATURE_MSSTORE").is_some() {
        "./capabilities-msstore/*.json"
    } else {
        "./capabilities/*.json"
    };
    tauri_build::try_build(tauri_build::Attributes::new().capabilities_path_pattern(capabilities))
        .expect("tauri build script failed")
}

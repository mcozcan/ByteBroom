// App Store build: startup items are not available inside the sandbox.
use serde::Serialize;

#[derive(Serialize)]
pub struct StartupItem {}

pub fn list() -> Result<Vec<StartupItem>, String> {
    Err("unavailable".into())
}

pub fn set(_id: &str, _on: bool) -> Result<(), String> {
    Err("unavailable".into())
}

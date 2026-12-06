use keyring::{Entry, Error as KeyringError};

const KEYRING_SERVICE: &str = "io.varejao.store.desktop";
const KEYRING_ACCOUNT: &str = "session-token";

fn session_entry() -> Result<Entry, String> {
    Entry::new(KEYRING_SERVICE, KEYRING_ACCOUNT).map_err(|error| error.to_string())
}

/// Stores the better-auth session token in the operating system credential vault.
#[tauri::command]
fn save_session_token(token: String) -> Result<(), String> {
    let token = token.trim();

    if token.is_empty() {
        return Err("Session token must not be empty".to_string());
    }

    session_entry()?
        .set_password(token)
        .map_err(|error| error.to_string())
}

/// Loads the session token from the operating system credential vault.
#[tauri::command]
fn load_session_token() -> Result<Option<String>, String> {
    match session_entry()?.get_password() {
        Ok(token) => Ok(Some(token)),
        Err(KeyringError::NoEntry) => Ok(None),
        Err(error) => Err(error.to_string()),
    }
}

/// Removes the session token from the operating system credential vault.
#[tauri::command]
fn clear_session_token() -> Result<(), String> {
    match session_entry()?.delete_credential() {
        Ok(()) | Err(KeyringError::NoEntry) => Ok(()),
        Err(error) => Err(error.to_string()),
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            save_session_token,
            load_session_token,
            clear_session_token
        ])
        .run(tauri::generate_context!())
        .expect("error while running the desktop application");
}

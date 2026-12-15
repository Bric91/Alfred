//! Bric Studio branding for Alfred.
//!
//! Alfred is a fork of RustDesk. Upstream supports "custom clients" through a
//! signed `custom.txt`; this module applies the same kind of settings at
//! startup, compiled in, so the app works out of the box against the
//! Bric Studio server with no configuration on the customer's side.
//!
//! Everything a rebrand needs to change lives in the constants below.

use hbb_common::config;
use std::sync::Once;

/// Name shown in the UI and used for install paths, service names and config folders.
pub const APP_NAME: &str = "Alfred";

/// ID/rendezvous server (hbbs). The relay address is announced by the server itself.
pub const RENDEZVOUS_SERVER: &str = "alfred.bricstudio.it";

/// Public key of the server: the content of `data/id_ed25519.pub` on the VPS.
/// Not a secret. While empty, no key is enforced by the client.
pub const SERVER_KEY: &str = "";

/// Applies the branding. Safe to call more than once; must run before the
/// first read of `Config`, because the config path is derived from the app name.
pub fn apply() {
    static ONCE: Once = Once::new();
    ONCE.call_once(|| {
        *config::APP_NAME.write().unwrap() = APP_NAME.to_owned();

        // Overwrite (not default) settings: the server cannot be changed from the UI,
        // so a customer can never end up pointing at the wrong server.
        let mut settings = config::OVERWRITE_SETTINGS.write().unwrap();
        settings.insert(
            "custom-rendezvous-server".to_owned(),
            RENDEZVOUS_SERVER.to_owned(),
        );
        if !SERVER_KEY.is_empty() {
            settings.insert("key".to_owned(), SERVER_KEY.to_owned());
        }
    });
}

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

/// Public key of the server (its `id_ed25519.pub`).
/// Not a secret. While empty, no key is enforced by the client.
pub const SERVER_KEY: &str = "vDCJIuyQk1sIu4iv+25sPIIiJsieO6UQd5CwvzmlSW4=";

/// Whether the app may ask third-party STUN servers (Cloudflare, Google, Antisip, Nextcloud)
/// for this computer's public address. Off: the user's IP address goes to nobody but the
/// Bric Studio server. It also rules out the WebRTC transport, whose ICE agent asks the same
/// servers; connections use the IPv4 punch, the locally known IPv6 address, or the relay.
pub const USE_THIRD_PARTY_STUN: bool = false;

/// Whether to send the heartbeat and the device sheet (computer name, user, OS, CPU, memory)
/// to the server. Only the commercial server's API reads them. The audit records of
/// `server/connection.rs` do not depend on this.
pub const SEND_DEVICE_INFO: bool = false;

/// A launcher whose file name contains this marker (any case) starts Alfred in
/// client mode: the simplified variant handed to customers, which can only
/// receive support. The release workflow publishes the same executable a second
/// time under such a name, so one build serves both technicians and customers.
/// It also matches the copies already handed out under the earlier name "Alfred-Cliente".
pub const CLIENT_MARKER: &str = "client";

/// Name of the file the user actually started. The Windows portable launcher
/// unpacks and runs an inner `rustdesk.exe` and passes its own name in this
/// variable, so prefer it over the current executable.
fn launcher_name() -> String {
    std::env::var(crate::common::PORTABLE_APPNAME_RUNTIME_ENV_KEY)
        .ok()
        .or_else(|| {
            std::env::current_exe()
                .ok()
                .and_then(|p| p.file_name().map(|n| n.to_string_lossy().into_owned()))
        })
        .unwrap_or_default()
}

/// Whether this process was started from a client launcher.
pub fn is_client() -> bool {
    launcher_name().to_lowercase().contains(CLIENT_MARKER)
}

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
        drop(settings);

        // The side column shows the Alfred mark (flutter/assets/logo_*.png) in place of
        // the "Powered by RustDesk" line; the credits stay in the About page.
        config::BUILTIN_SETTINGS
            .write()
            .unwrap()
            .insert("hide-powered-by-me".to_owned(), "Y".to_owned());

        let mut hard = config::HARD_SETTINGS.write().unwrap();
        // Accounts, the shared address book and device groups need the API of the
        // commercial server (port 21114), which the open source server does not have.
        for key in ["disable-account", "disable-ab", "disable-group-panel"] {
            hard.insert(key.to_owned(), "Y".to_owned());
        }
        if is_client() {
            // Receive-only, nothing to install or configure.
            hard.insert("conn-type".to_owned(), "incoming".to_owned());
            for key in ["disable-installation", "disable-settings"] {
                hard.insert(key.to_owned(), "Y".to_owned());
            }
        }
    });
}

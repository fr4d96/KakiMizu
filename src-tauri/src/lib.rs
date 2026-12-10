// Native shell for the App Store / Play Store build.
// The UI is the same React app in ../web; reminders use on-device scheduled notifications.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_notification::init())
        .run(tauri::generate_context!())
        .expect("error while running Mizu");
}

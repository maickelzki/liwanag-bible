// Light Bible for Windows: the same app as on the phone (the www folder), in a desktop window.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    light_bible_lib::run()
}

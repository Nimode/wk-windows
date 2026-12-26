//! The target window's title as shown in WK's picker: trimmed, without
//! control characters, and capped so a hostile title cannot flood the UI.

const MAX_TITLE_CHARS: usize = 300;

pub fn clean_title(utf16: &[u16]) -> String {
    let text = String::from_utf16_lossy(utf16);
    let cleaned: String = text
        .chars()
        .map(|c| if c.is_control() { ' ' } else { c })
        .collect();
    cleaned.trim().chars().take(MAX_TITLE_CHARS).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn wide(text: &str) -> Vec<u16> {
        text.encode_utf16().collect()
    }

    #[test]
    fn keeps_normal_titles() {
        assert_eq!(clean_title(&wide("登录 - GitHub - Google Chrome")), "登录 - GitHub - Google Chrome");
    }

    #[test]
    fn replaces_control_characters_and_trims() {
        assert_eq!(clean_title(&wide("  a\tb\r\nc  ")), "a b  c");
    }

    #[test]
    fn caps_the_length() {
        let long = "x".repeat(1000);
        assert_eq!(clean_title(&wide(&long)).chars().count(), MAX_TITLE_CHARS);
    }

    #[test]
    fn survives_lone_surrogates() {
        assert_eq!(clean_title(&[0x61, 0xD800, 0x62]), "a\u{FFFD}b");
    }
}
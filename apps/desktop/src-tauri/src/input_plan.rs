//! What auto-type sends, as plain data: each character becomes a Unicode
//! key press and release (`KEYEVENTF_UNICODE`), one per UTF-16 code unit, so
//! characters outside the BMP go out as their surrogate pair. Kept free of
//! Win32 types so it can be tested on any platform.

pub const VK_TAB: u16 = 0x09;
pub const VK_RETURN: u16 = 0x0D;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Key {
    /// A UTF-16 code unit sent with `KEYEVENTF_UNICODE`.
    Unicode(u16),
    /// A virtual-key code such as Tab or Enter.
    Virtual(u16),
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct KeyStroke {
    pub key: Key,
    pub up: bool,
}

fn press(key: Key) -> [KeyStroke; 2] {
    [KeyStroke { key, up: false }, KeyStroke { key, up: true }]
}

pub fn plan_text(text: &str) -> Vec<KeyStroke> {
    text.encode_utf16()
        .flat_map(|unit| press(Key::Unicode(unit)))
        .collect()
}

pub fn plan_key(virtual_key: u16) -> Vec<KeyStroke> {
    press(Key::Virtual(virtual_key)).to_vec()
}

/// Overwrites planned strokes so typed secrets do not linger in memory.
pub fn wipe(strokes: &mut Vec<KeyStroke>) {
    for stroke in strokes.iter_mut() {
        *stroke = KeyStroke {
            key: Key::Unicode(0),
            up: false,
        };
    }
    strokes.clear();
}

#[cfg(test)]
mod tests {
    use super::*;

    fn units(strokes: &[KeyStroke]) -> Vec<(u16, bool)> {
        strokes
            .iter()
            .map(|stroke| match stroke.key {
                Key::Unicode(unit) => (unit, stroke.up),
                Key::Virtual(vk) => (vk, stroke.up),
            })
            .collect()
    }

    #[test]
    fn presses_and_releases_each_character() {
        assert_eq!(
            units(&plan_text("ab")),
            vec![(0x61, false), (0x61, true), (0x62, false), (0x62, true)]
        );
    }

    #[test]
    fn sends_chinese_as_single_units() {
        assert_eq!(units(&plan_text("密")), vec![(0x5BC6, false), (0x5BC6, true)]);
    }

    #[test]
    fn splits_characters_outside_the_bmp_into_surrogate_pairs() {
        // U+1F511 KEY is D83D DD11 in UTF-16.
        assert_eq!(
            units(&plan_text("🔑")),
            vec![(0xD83D, false), (0xD83D, true), (0xDD11, false), (0xDD11, true)]
        );
    }

    #[test]
    fn empty_text_sends_nothing() {
        assert!(plan_text("").is_empty());
    }

    #[test]
    fn plans_virtual_keys() {
        assert_eq!(
            plan_key(VK_TAB),
            vec![
                KeyStroke { key: Key::Virtual(VK_TAB), up: false },
                KeyStroke { key: Key::Virtual(VK_TAB), up: true },
            ]
        );
    }

    #[test]
    fn wipe_clears_the_plan() {
        let mut strokes = plan_text("secret");
        wipe(&mut strokes);
        assert!(strokes.is_empty());
    }
}
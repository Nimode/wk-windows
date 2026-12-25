//! Tray tooltip text: "WK", then one line of unread mail per mailbox.

use crate::mail_unread::MailboxUnread;

/// Windows keeps 128 UTF-16 units of a tray tooltip, the closing NUL included.
pub const TOOLTIP_MAX_UTF16: usize = 127;
/// Longer mailbox names are shortened so one name cannot fill the tooltip.
const LABEL_MAX_UTF16: usize = 40;
const TITLE: &str = "WK";
const ELLIPSIS: &str = "…";

fn utf16_len(text: &str) -> usize {
    text.encode_utf16().count()
}

/// Cuts `text` to at most `max` UTF-16 units, ending in "…" when cut.
fn truncate_utf16(text: &str, max: usize) -> String {
    if utf16_len(text) <= max {
        return text.to_string();
    }
    let budget = max.saturating_sub(utf16_len(ELLIPSIS));
    let mut used = 0;
    let mut out = String::new();
    for c in text.chars() {
        if used + c.len_utf16() > budget {
            break;
        }
        used += c.len_utf16();
        out.push(c);
    }
    out.push_str(ELLIPSIS);
    out
}

fn mailbox_line(mailbox: &MailboxUnread) -> String {
    // A name with line breaks must not break the one-line-per-mailbox layout.
    let label = mailbox.label.split_whitespace().collect::<Vec<_>>().join(" ");
    let label = truncate_utf16(&label, LABEL_MAX_UTF16);
    if mailbox.count == 0 {
        format!("{}：无未读", label)
    } else {
        format!("{}：{} 封未读", label, mailbox.count)
    }
}

/// "WK" and one line per mailbox, joined with "\n", within
/// [`TOOLTIP_MAX_UTF16`]. Lines that do not fit are dropped from the end and
/// a final "…" line says so.
pub fn format_mail_tooltip(mailboxes: &[MailboxUnread]) -> String {
    let mut text = TITLE.to_string();
    let mut used = utf16_len(TITLE);
    // Room for "\n…" whenever another line could still follow.
    let more_marker = 1 + utf16_len(ELLIPSIS);

    for (index, mailbox) in mailboxes.iter().enumerate() {
        let line = mailbox_line(mailbox);
        let cost = 1 + utf16_len(&line);
        let reserve = if index + 1 == mailboxes.len() { 0 } else { more_marker };
        if used + cost + reserve > TOOLTIP_MAX_UTF16 {
            text.push('\n');
            text.push_str(ELLIPSIS);
            return text;
        }
        text.push('\n');
        text.push_str(&line);
        used += cost;
    }
    text
}

#[cfg(test)]
mod tests {
    use super::*;

    fn mailbox(label: &str, count: u64) -> MailboxUnread {
        MailboxUnread { label: label.to_string(), count }
    }

    #[test]
    fn is_just_wk_without_mailboxes() {
        assert_eq!(format_mail_tooltip(&[]), "WK");
    }

    #[test]
    fn lists_each_mailbox_on_its_own_line() {
        let text = format_mail_tooltip(&[mailbox("工作 QQ", 12), mailbox("家里 163", 0)]);
        assert_eq!(text, "WK\n工作 QQ：12 封未读\n家里 163：无未读");
    }

    #[test]
    fn keeps_a_name_on_one_line() {
        let text = format_mail_tooltip(&[mailbox(" 工作\n邮箱 ", 1)]);
        assert_eq!(text, "WK\n工作 邮箱：1 封未读");
    }

    #[test]
    fn shortens_an_overly_long_name() {
        let long = "很".repeat(60);
        let text = format_mail_tooltip(&[mailbox(&long, 3)]);
        let expected = format!("WK\n{}…：3 封未读", "很".repeat(39));
        assert_eq!(text, expected);
        assert!(utf16_len(&text) <= TOOLTIP_MAX_UTF16);
    }

    #[test]
    fn drops_whole_lines_from_the_end_and_marks_it() {
        let mailboxes: Vec<_> = (1..=20)
            .map(|n| mailbox(&format!("邮箱{}", n), n))
            .collect();
        let text = format_mail_tooltip(&mailboxes);

        assert!(utf16_len(&text) <= TOOLTIP_MAX_UTF16);
        let lines: Vec<&str> = text.split('\n').collect();
        assert_eq!(lines.first(), Some(&"WK"));
        assert_eq!(lines.last(), Some(&"…"));
        assert_eq!(lines[1], "邮箱1：1 封未读");
        // Every line kept is a whole mailbox line, in order.
        for (index, line) in lines[1..lines.len() - 1].iter().enumerate() {
            let n = index + 1;
            assert_eq!(*line, format!("邮箱{}：{} 封未读", n, n));
        }
        assert!(lines.len() < mailboxes.len() + 1);
    }

    #[test]
    fn marks_a_last_line_that_does_not_fit() {
        // "ABCDE：1 封未读" is 11 units, 12 with its "\n"; "WK" is 2.
        let mut mailboxes: Vec<_> = (0..11).map(|_| mailbox("ABCDE", 1)).collect();
        // 2 + 11 * 12 = 134 > 127: the last line gives way to "…".
        let text = format_mail_tooltip(&mailboxes);
        assert!(text.ends_with("\n…"));
        assert_eq!(text.matches("ABCDE").count(), 10);
        assert_eq!(utf16_len(&text), 2 + 10 * 12 + 2);

        // 2 + 10 * 12 = 122 fits without a marker.
        mailboxes.truncate(10);
        let text = format_mail_tooltip(&mailboxes);
        assert!(!text.ends_with('…'));
        assert_eq!(utf16_len(&text), 122);
    }

    #[test]
    fn fills_the_limit_exactly_with_a_last_line() {
        // 2 + 9 * 12 = 110 units, and "ABCDEFGHIJ：1 封未读" costs 17 more.
        let mut mailboxes: Vec<_> = (0..9).map(|_| mailbox("ABCDE", 1)).collect();
        mailboxes.push(mailbox("ABCDEFGHIJ", 1));
        let text = format_mail_tooltip(&mailboxes);
        assert_eq!(utf16_len(&text), TOOLTIP_MAX_UTF16);
        assert!(text.ends_with("ABCDEFGHIJ：1 封未读"));

        // Followed by another mailbox it no longer fits beside the marker.
        mailboxes.push(mailbox("X", 1));
        let text = format_mail_tooltip(&mailboxes);
        assert!(text.ends_with("ABCDE：1 封未读\n…"));
        assert_eq!(utf16_len(&text), 112);
    }

    #[test]
    fn counts_utf16_units_not_bytes_or_chars() {
        assert_eq!(utf16_len("WK"), 2);
        assert_eq!(utf16_len("邮件"), 2);
        assert_eq!(utf16_len("📬"), 2);
        assert_eq!(truncate_utf16("📬📬📬", 4), "📬…");
    }
}

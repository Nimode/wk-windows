//! The sidecar's unread mail answer for the tray:
//! `{"count":15,"accounts":[{"label":"工作 QQ","count":12}, ...]}`.

use serde::Deserialize;

/// Unread INBOX mail of one enabled mailbox, in the user's order.
#[derive(Debug, Clone, PartialEq, Eq, Deserialize)]
pub struct MailboxUnread {
    pub label: String,
    pub count: u64,
}

#[derive(Debug, Deserialize)]
pub struct MailUnread {
    #[serde(default)]
    pub accounts: Vec<MailboxUnread>,
}

/// Parses the response body. Only the outermost `{...}` is read, so the
/// chunk-size lines of a chunked body around it do not matter.
pub fn parse_mail_unread(body: &str) -> Option<MailUnread> {
    let start = body.find('{')?;
    let end = body.rfind('}')?;
    if end < start {
        return None;
    }
    serde_json::from_str(&body[start..=end]).ok()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_accounts_in_order() {
        let body = r#"{"count":15,"accounts":[{"label":"工作 QQ","count":12},{"label":"家里 163","count":3}]}"#;
        let parsed = parse_mail_unread(body).expect("valid body");
        assert_eq!(
            parsed.accounts,
            vec![
                MailboxUnread { label: "工作 QQ".into(), count: 12 },
                MailboxUnread { label: "家里 163".into(), count: 3 },
            ]
        );
    }

    #[test]
    fn reads_a_chunked_body() {
        let body = "3b\r\n{\"count\":2,\"accounts\":[{\"label\":\"QQ\",\"count\":2}]}\r\n0\r\n\r\n";
        let parsed = parse_mail_unread(body).expect("chunked body");
        assert_eq!(parsed.accounts, vec![MailboxUnread { label: "QQ".into(), count: 2 }]);
    }

    #[test]
    fn treats_a_missing_account_list_as_empty() {
        let parsed = parse_mail_unread(r#"{"count":0}"#).expect("old body");
        assert!(parsed.accounts.is_empty());
    }

    #[test]
    fn rejects_bodies_without_json() {
        assert!(parse_mail_unread("").is_none());
        assert!(parse_mail_unread("} not json {").is_none());
        assert!(parse_mail_unread("{\"accounts\":[{\"label\":1}]}").is_none());
    }
}

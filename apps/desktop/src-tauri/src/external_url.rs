//! Which addresses `open_external_url` may hand to the system browser: only
//! plain http(s) URLs, so the web page cannot launch files or other schemes.

const MAX_URL_LEN: usize = 2048;

pub fn checked_external_url(url: &str) -> Option<&str> {
    if url.is_empty() || url.len() > MAX_URL_LEN {
        return None;
    }
    if url
        .chars()
        .any(|c| c.is_control() || c.is_whitespace() || c == '"' || c == '<' || c == '>' || c == '\\')
    {
        return None;
    }
    let lower = url.to_ascii_lowercase();
    let rest = lower
        .strip_prefix("https://")
        .or_else(|| lower.strip_prefix("http://"))?;
    let authority = rest.split(['/', '?', '#']).next().unwrap_or("");
    if authority.is_empty() || authority.contains('@') || authority.starts_with(':') {
        return None;
    }
    Some(url)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn accepts_web_addresses() {
        for url in [
            "https://github.com/login",
            "http://192.168.1.1:8080/admin?x=1#top",
            "HTTPS://Example.com",
        ] {
            assert_eq!(checked_external_url(url), Some(url), "{url}");
        }
    }

    #[test]
    fn rejects_everything_else() {
        for url in [
            "",
            "file:///C:/Windows/System32/calc.exe",
            "javascript:alert(1)",
            "ms-settings:privacy",
            "C:\\Windows\\notepad.exe",
            "https://",
            "https:///path",
            "https://user:pw@example.com",
            "https://exa mple.com",
            "https://example.com/\"quoted\"",
            "http://:80",
        ] {
            assert_eq!(checked_external_url(url), None, "{url}");
        }
        assert_eq!(checked_external_url(&format!("https://a.com/{}", "x".repeat(3000))), None);
    }
}
//! Target windows waiting for the user to pick an entry. Each Ctrl+Alt+K
//! press gets a random request id; the web app answers with it once, and
//! unanswered requests expire after two minutes.

use std::collections::HashMap;
use std::time::{Duration, Instant};

pub const REQUEST_TTL: Duration = Duration::from_secs(120);

#[derive(Default)]
pub struct PendingTargets {
    targets: HashMap<String, (isize, Instant)>,
}

impl PendingTargets {
    pub fn insert(&mut self, request_id: String, hwnd: isize, now: Instant) {
        self.prune(now);
        self.targets.insert(request_id, (hwnd, now));
    }

    /// One-shot: the target is removed whether or not typing succeeds.
    pub fn take(&mut self, request_id: &str, now: Instant) -> Option<isize> {
        self.prune(now);
        self.targets.remove(request_id).map(|(hwnd, _)| hwnd)
    }

    pub fn cancel(&mut self, request_id: &str) {
        self.targets.remove(request_id);
    }

    fn prune(&mut self, now: Instant) {
        self.targets
            .retain(|_, (_, created)| now.saturating_duration_since(*created) < REQUEST_TTL);
    }

    #[cfg(test)]
    fn len(&self) -> usize {
        self.targets.len()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn hands_out_a_target_once() {
        let now = Instant::now();
        let mut pending = PendingTargets::default();
        pending.insert("a".into(), 42, now);
        assert_eq!(pending.take("a", now), Some(42));
        assert_eq!(pending.take("a", now), None);
    }

    #[test]
    fn unknown_ids_get_nothing() {
        let now = Instant::now();
        let mut pending = PendingTargets::default();
        pending.insert("a".into(), 42, now);
        assert_eq!(pending.take("b", now), None);
        assert_eq!(pending.take("a", now), Some(42));
    }

    #[test]
    fn expires_after_two_minutes() {
        let start = Instant::now();
        let mut pending = PendingTargets::default();
        pending.insert("old".into(), 1, start);
        let almost = start + REQUEST_TTL - Duration::from_millis(1);
        pending.insert("fresh".into(), 2, almost);
        assert_eq!(pending.len(), 2);

        let later = start + REQUEST_TTL;
        assert_eq!(pending.take("old", later), None);
        assert_eq!(pending.take("fresh", later), Some(2));
    }

    #[test]
    fn cancel_forgets_the_target() {
        let now = Instant::now();
        let mut pending = PendingTargets::default();
        pending.insert("a".into(), 7, now);
        pending.cancel("a");
        assert_eq!(pending.take("a", now), None);
    }
}
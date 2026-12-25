//! The server outlives the window that started it, so it must not keep the
//! folder it was started in: Windows would refuse to delete it.

use std::path::Path;
use std::process::{Command, Stdio};
use std::time::{Duration, Instant};

fn nexd(cwd: &Path, home: &Path) -> Command {
    let mut cmd = Command::new(env!("CARGO_BIN_EXE_nexd"));
    cmd.current_dir(cwd)
        .env("NEX_HOME", home)
        .env("NEX_REX_LISTEN", "none")
        .env_remove("NEX_SHELL")
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null());
    cmd
}

#[test]
fn the_folder_it_was_started_in_can_be_deleted() {
    let root = std::env::temp_dir().join(format!("nexd-start-folder-{}", std::process::id()));
    let start = root.join("project");
    std::fs::create_dir_all(&start).unwrap();

    // With a session, so its first pane's shell and console run too. The
    // relative `NEX_HOME` is still the one beside the folder it left.
    let mut server = nexd(&start, Path::new("../home")).spawn().unwrap();
    let endpoint = root.join("home").join("server.json");
    let deadline = Instant::now() + Duration::from_secs(20);
    while !endpoint.is_file() && Instant::now() < deadline {
        std::thread::sleep(Duration::from_millis(50));
    }
    let started = endpoint.is_file();
    #[cfg(target_os = "linux")]
    let working_folder = std::fs::read_link(format!("/proc/{}/cwd", server.id()));
    let deleted = std::fs::remove_dir(&start);

    let _ = nexd(&root, &root.join("home")).arg("--stop").status();
    let _ = server.kill();
    let _ = server.wait();
    let _ = std::fs::remove_dir_all(&root);

    assert!(started, "the server did not start");
    #[cfg(target_os = "linux")]
    assert_ne!(working_folder.unwrap(), start);
    deleted.unwrap();
}

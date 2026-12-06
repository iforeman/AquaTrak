use std::time::Duration;

use tauri::Manager;

pub fn tuned_options(path: &std::path::Path) -> sqlx::sqlite::SqliteConnectOptions {
    sqlx::sqlite::SqliteConnectOptions::new()
        .filename(path)
        .create_if_missing(true)
        .journal_mode(sqlx::sqlite::SqliteJournalMode::Wal)
        .synchronous(sqlx::sqlite::SqliteSynchronous::Normal)
        .busy_timeout(Duration::from_secs(5))
        .pragma("mmap_size", "268435456")
        .pragma("cache_size", "-16000")
        .pragma("temp_store", "MEMORY")
}

pub async fn tuned_pool(path: &std::path::Path) -> Result<sqlx::SqlitePool, sqlx::Error> {
    sqlx::sqlite::SqlitePoolOptions::new()
        .max_connections(8)
        .connect_with(tuned_options(path))
        .await
}

async fn fetch_pool(app: &tauri::AppHandle) -> Option<sqlx::SqlitePool> {
    let state = app.state::<tauri_plugin_sql::DbInstances>();
    let instances = state.0.read().await;
    match instances.get(crate::DB_URL) {
        Some(tauri_plugin_sql::DbPool::Sqlite(pool)) => Some(pool.clone()),
        _ => None,
    }
}

pub async fn maintain(pool: &sqlx::SqlitePool) -> Result<(), sqlx::Error> {
    sqlx::query("PRAGMA optimize").execute(pool).await?;
    sqlx::query("PRAGMA wal_checkpoint(PASSIVE)").execute(pool).await?;
    Ok(())
}

pub fn spawn_maintenance(app: tauri::AppHandle) {
    tauri::async_runtime::spawn(async move {
        let pool = match fetch_pool(&app).await {
            Some(pool) => pool,
            None => {
                eprintln!("db_tuning: spawn_maintenance: no open database; not starting maintenance");
                return;
            }
        };

        if let Err(e) = sqlx::query("PRAGMA optimize=0x10002").execute(&pool).await {
            eprintln!("db_tuning: initial PRAGMA optimize failed: {e}");
        }

        let mut interval = tokio::time::interval(Duration::from_secs(3600));
        interval.tick().await;
        loop {
            interval.tick().await;
            if let Err(e) = maintain(&pool).await {
                eprintln!("db_tuning: hourly maintenance failed: {e}");
            }
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn tuned_pool_applies_every_pragma_on_each_connection() {
        let now_nanos = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_nanos())
            .unwrap_or(0);
        let path = std::env::temp_dir().join(format!(
            "aquatic_db_tuning_{}_{}.db",
            std::process::id(),
            now_nanos
        ));

        let pool = tuned_pool(&path).await.unwrap();

        let c1 = pool.acquire().await.unwrap();
        let c2 = pool.acquire().await.unwrap();
        let conns = [c1, c2];

        for mut c in conns {
            let synchronous: i32 = sqlx::query_scalar("PRAGMA synchronous")
                .fetch_one(&mut *c)
                .await
                .unwrap();
            assert_eq!(synchronous, 1, "synchronous should be NORMAL (1)");

            let temp_store: i32 = sqlx::query_scalar("PRAGMA temp_store")
                .fetch_one(&mut *c)
                .await
                .unwrap();
            assert_eq!(temp_store, 2, "temp_store should be MEMORY (2)");

            let cache_size: i32 = sqlx::query_scalar("PRAGMA cache_size")
                .fetch_one(&mut *c)
                .await
                .unwrap();
            assert_eq!(cache_size, -16000, "cache_size should be -16000");

            let mmap_size: i32 = sqlx::query_scalar("PRAGMA mmap_size")
                .fetch_one(&mut *c)
                .await
                .unwrap();
            assert_eq!(mmap_size, 268435456, "mmap_size should be 268435456");

            let journal_mode: String = sqlx::query_scalar("PRAGMA journal_mode")
                .fetch_one(&mut *c)
                .await
                .unwrap();
            assert_eq!(
                journal_mode.to_ascii_lowercase(),
                "wal",
                "journal_mode should be wal"
            );
        }

        drop(pool);

        let _ = std::fs::remove_file(&path);
        let _ = std::fs::remove_file(path.with_extension("db-wal"));
        let _ = std::fs::remove_file(path.with_extension("db-shm"));
    }

    #[tokio::test]
    async fn maintain_runs_on_a_real_pool() {
        let now_nanos = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_nanos())
            .unwrap_or(0);
        let path = std::env::temp_dir().join(format!(
            "aquatic_maintain_{}_{}.db",
            std::process::id(),
            now_nanos
        ));

        let pool = tuned_pool(&path).await.unwrap();
        sqlx::query("CREATE TABLE t (id INTEGER PRIMARY KEY, note TEXT)")
            .execute(&pool)
            .await
            .unwrap();
        sqlx::query("INSERT INTO t (note) VALUES ('row one')")
            .execute(&pool)
            .await
            .unwrap();

        maintain(&pool).await.unwrap();

        drop(pool);

        let _ = std::fs::remove_file(&path);
        let _ = std::fs::remove_file(path.with_extension("db-wal"));
        let _ = std::fs::remove_file(path.with_extension("db-shm"));
    }
}

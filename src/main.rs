use rocket::{fs::FileServer, response::content, tokio};
use sha2::{Sha256, Digest};

// Festlegung der erlaubten Dateitypen
const ALLOWED_FILE_SUFFIXES: [&str; 7] = [".png", ".jpg", ".jpeg", ".webp", ".svg", ".bmp", ".gif"];

#[macro_use] extern crate rocket;

#[get("/image_names")]
async fn image_names() -> content::RawJson<String> {
    let mut file_names: Vec<(String, String)> = Vec::new();

    if let Some(mut immer_entries) = get_paths_from_folder("immer".to_string()).await {
        file_names.append(&mut immer_entries);
    }


    let month_date = chrono::Local::now().format("%m-%d").to_string();
    if let Some(mut month_entries) = get_paths_from_folder(month_date).await {
        file_names.append(&mut month_entries);
    }


    let week = chrono::Local::now().format("%V").to_string();
    if let Some(mut week_entries) = get_paths_from_folder(format!("kw-{}", week)).await {
        file_names.append(&mut week_entries);
    }

    let filtered_file_names = filter_for_allowed_file_types(file_names);

    content::RawJson(serde_json::to_string(&filtered_file_names).unwrap())
}

async fn get_paths_from_folder(folder: String) -> Option<Vec<(String, String)>> {
    if let Ok(entries) = tokio::fs::read_dir(format!("./images/{}", folder)).await {
        Some(get_file_paths(folder, entries).await)
    } else {
        None
    }
}

async fn get_file_paths(dir: String, mut filepaths: tokio::fs::ReadDir) -> Vec<(String, String)> {
    let mut paths: Vec<(String, String)> = Vec::new();
    while let Some(entry) = filepaths.next_entry().await.unwrap() {
        if !entry.file_type().await.unwrap().is_file() {
            continue;
        }
        let file_name = entry.file_name().into_string().unwrap();
        let hash = generate_file_hash(&entry.path()).await;
        paths.push((format!("{}/{}", dir, file_name), hash));
    }
    paths  
}

#[get("/config")]
async fn config() -> content::RawJson<String> {
    // read config from file
    let config_file = tokio::fs::read_to_string("./config.json").await.unwrap();
    let config: serde_json::Value = serde_json::from_str(&config_file).unwrap();
    content::RawJson(serde_json::to_string(&config).unwrap())
}

#[launch]
fn rocket() -> _ {
    rocket::build().mount("/", routes![image_names, config]).mount("/img/", FileServer::from("./images").rank(9)).mount("/", FileServer::from("./www"))
}

fn filter_for_allowed_file_types(file_names: Vec<(String, String)>) -> Vec<(String, String)> {
    let mut filtered_entries: Vec<(String, String)> = Vec::new();

    for (file_name, hash) in file_names {
        let mut allowed = false;
        for suffix in ALLOWED_FILE_SUFFIXES {
            if file_name.ends_with(suffix) {
                allowed = true;
                break;
            }
        }
        if allowed {
            filtered_entries.push((file_name, hash));
        }
    }

    return filtered_entries;
}

async fn generate_file_hash(path: &std::path::Path) -> String {
    // read file
    let bytes = tokio::fs::read(path).await;
    // generate hash
    let mut hasher = Sha256::new();
    hasher.update(bytes.unwrap());
    let hash = hasher.finalize();
    // turn hash into hex string by formatting each byte
    let hash_string = hash.iter().map(|b| format!("{:02x}", b)).collect::<String>();

    hash_string
}

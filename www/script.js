images_elem = document.getElementById("images")

var config = { // in milliseconds
  "slideshow_interval": 10*1000,
  "sync_interval": 30*60*1000,
}

var slideIndex = 0;

async function updateConfig() {
  // fetch config from server
  new_config = await fetch("/config").then(response => {
    return response.json();
  }).catch((error) => {
    console.error("There has been a problem with your fetch operation:", error);
    return null;
  });
  // handle no server response
  if (new_config == null) {
    console.log("No response from server when loading config.")
    return
  }
  console.log("Fetched new config:", new_config)
  config = new_config
}


function openFullscreen() {
  fsDiv = document.getElementById("fullscreen_div")
  if (fsDiv.requestFullscreen) {
    fsDiv.requestFullscreen();
  } else if (fsDiv.webkitRequestFullscreen) { /* Safari */
    fsDiv.webkitRequestFullscreen();
  } else if (fsDiv.msRequestFullscreen) { /* IE11 */
    fsDiv.msRequestFullscreen();
  }
}

async function loadImageNames() {
  //handle server not responding
    image_names = await fetch("/image_names").then(response => {
      return response.json();
    }).catch((error) => {
      console.error("There has been a problem with your fetch operation:", error);
      return null;
    });
    return image_names;
}

async function updateStorage() {
  new_image_names = await loadImageNames();
  updateslideshow = false
  // handle no server response
  if (new_image_names == null) {
    console.log("No response from server when loading image names.")
    return
  }

  // get what images are already stored
  saved_images = localStorage.getItem("saved_images")
  if (saved_images == null) {
    saved_images = [] // array is filled with [filename, hash] pairs
  } else {
    saved_images = JSON.parse(saved_images)
  };
  // check for new images
  for (new_image of new_image_names) {
    if (!saved_images.some(item => item[0] === new_image[0] && item[1] === new_image[1])) {
      await downloadImageToStorage(new_image);
      saved_images.push(new_image)
      updateslideshow = true
    }
  }
  // check for deleted images
  for (saved_image of saved_images) {
    if (!new_image_names.some(item => item[0] === saved_image[0] && item[1] === saved_image[1])) {
      console.log("Deleting image from storage:", saved_image)
      deleteFromIndexDB(saved_image[0]);
      saved_images = saved_images.filter(item => !(item[0] === saved_image[0] && item[1] === saved_image[1]))
      updateslideshow = true
    }
  }
  localStorage.setItem("saved_images", JSON.stringify(saved_images))
  if (updateslideshow) {
    await setupSlideshow();
  }
}

async function downloadImageToStorage(image_name) {
  console.log("Downloading image to storage:", image_name)
  console.log("image url:", "/"+ encodeURI(image_name[0]))
  // save image to localstorage

  //download image data
  const blob = await fetch("/img/"+ encodeURI(image_name[0])).then(data => {
    return data.blob()
  });

  // write to indexdb
  const reader = new FileReader();
  reader.onloadend = function() {
    const base64data = reader.result;
    saveToIndexDB(image_name[0], base64data);
  }
  reader.readAsDataURL(blob);

}


async function syncStorage() {
  await updateConfig();
  await updateStorage();
  setTimeout(syncStorage, config["sync_interval"]);
  clearUnusedImagesFromIndexDB();
}

async function setupSlideshow() {
  console.log("Setting up slideshow")
  // build slideshow from localstorage
  // wait for 100ms to ensure localstorage is updated
  await new Promise(r => setTimeout(r, 100));
  image_names = JSON.parse(localStorage.getItem("saved_images"))

  // clear existing images
  images_elem.innerHTML = ""

  // add images from localstorage
  for (image_name of image_names) {
    data_url = await getFromIndexDB(image_name[0]);
    const div = document.createElement('div');
    div.className = 'mySlides fade'
    div.style.height = "100%"
    div.style.width = "100%"
    const img = document.createElement('img');
    img.src = data_url;
    img.style.objectFit = "contain"
    img.style.height = "100%"
    img.style.width = "100%"
    div.appendChild(img);
    images_elem.appendChild(div)
  }
  // handle case of no images
  if (image_names.length == 0) {
    const div = document.createElement('div');
    div.className = 'mySlides fade'
    div.style.height = "100%"
    div.style.width = "100%"
    const msg = document.createElement('div');
    msg.innerText = "No images available"
    msg.style.color = "white"
    msg.style.fontSize = "48px"
    msg.style.position = "absolute"
    msg.style.top = "50%"
    msg.style.left = "50%"
    msg.style.transform = "translate(-50%, -50%)"
    div.appendChild(msg);
    images_elem.appendChild(div)
  }

}


async function scroll_slideshow() {
  console.log("Scrolling slideshow")
  let i;
  let slides = document.getElementsByClassName("mySlides");
  for (i = 0; i < slides.length; i++) {
    slides[i].style.display = "none";
  }
  slideIndex++;
  if (slideIndex > slides.length) {slideIndex = 1}
  slides[slideIndex-1].style.display = "block";

  // update slide counter
  const counter = document.getElementById("slide counter");
  counter.innerText = `${slideIndex} / ${slides.length}`;
  setTimeout(scroll_slideshow, config["slideshow_interval"]);
}


// Initialize on DOM load
addEventListener("DOMContentLoaded", async (event) => {
    await syncStorage()
    await setupSlideshow()
    scroll_slideshow()
})

// Open in fullscreen on click
addEventListener("click", openFullscreen);


function saveToIndexDB(image_name, data) {
  const request = indexedDB.open("imageDB", 1);

  request.onupgradeneeded = function(event) {
    const db = event.target.result;
    if (!db.objectStoreNames.contains("images")) {
      db.createObjectStore("images", { keyPath: "name" });
    }
  };

  request.onsuccess = function(event) {
    const db = event.target.result;
    const transaction = db.transaction(["images"], "readwrite");
    const store = transaction.objectStore("images");
    store.add({ name: image_name, data: data });
  };
}


function getFromIndexDB(image_name) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("imageDB", 1);

    request.onsuccess = function(event) {
      const db = event.target.result;
      const transaction = db.transaction(["images"], "readonly");
      const store = transaction.objectStore("images");
      const getRequest = store.get(image_name);

      getRequest.onsuccess = function(event) {
        resolve(getRequest.result ? getRequest.result.data : null);
      };

      getRequest.onerror = function(event) {
        reject("Error retrieving image from IndexedDB");
      };
    };

    request.onerror = function(event) {
      reject("Error opening IndexedDB");
    };
  });
}

function deleteFromIndexDB(image_name) {
  const request = indexedDB.open("imageDB", 1);

  request.onsuccess = function(event) {
    const db = event.target.result;
    const transaction = db.transaction(["images"], "readwrite");
    const store = transaction.objectStore("images");
    store.delete(image_name);
  };
}

function initializeIndexDB() {
  const request = indexedDB.open("imageDB", 1);

  request.onupgradeneeded = function(event) {
    const db = event.target.result;
    if (!db.objectStoreNames.contains("images")) {
      db.createObjectStore("images", { keyPath: "name" });
    }
  };

  request.onsuccess = function(event) {
    console.log("IndexedDB initialized successfully");
  };

  request.onerror = function(event) {
    console.error("Error initializing IndexedDB");
  };
}

function clearUnusedImagesFromIndexDB() {
  const request = indexedDB.open("imageDB", 1);

  request.onsuccess = function(event) {
    const db = event.target.result;
    const transaction = db.transaction(["images"], "readwrite");
    const store = transaction.objectStore("images");

    // Get all keys from the object store
    const getAllKeysRequest = store.getAllKeys();

    getAllKeysRequest.onsuccess = function(event) {
      const allKeys = event.target.result;

      // Get the list of saved images from localStorage
      const savedImages = JSON.parse(localStorage.getItem("saved_images")) || [];
      const savedImageNames = savedImages.map(item => item[0]);

      // Delete keys that are not in the saved images list
      allKeys.forEach(key => {
        if (!savedImageNames.includes(key)) {
          store.delete(key);
          console.log(`Deleted unused image from IndexedDB: ${key}`);
        }
      });
    };

    getAllKeysRequest.onerror = function(event) {
      console.error("Error retrieving keys from IndexedDB");
    };
  };

  request.onerror = function(event) {
    console.error("Error opening IndexedDB");
  };
}


// Initialize IndexedDB when the script loads
initializeIndexDB();

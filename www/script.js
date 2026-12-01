images_elem = document.getElementById("images")

var config = { // in milliseconds
  "slideshow_interval": 10*1000,
  "sync_interval": 30*60*1000,
  "stream": false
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
  // if config stream:true, redirect to /stream.html
  if (config.stream == "true") {
    window.location.href = "/stream.html";
  }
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
      deleteImageFromStorage(saved_image);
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

  // write to localstorage
  const reader = new FileReader();
  reader.onload = function() {
  localStorage.setItem(image_name, reader.result);
  };
  await reader.readAsDataURL(blob);
  console.log("Saved image to storage:", image_name)
}

function deleteImageFromStorage(image_name) {
  localStorage.removeItem(image_name);
}

async function syncStorage() {
  await updateConfig();
  await updateStorage();
  setTimeout(syncStorage, config["sync_interval"]);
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
    data_url = localStorage.getItem(image_name);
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

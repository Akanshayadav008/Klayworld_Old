import React, { useEffect, useState } from 'react';
import { db } from './../../firebaseConfig';
import { doc, getDoc } from 'firebase/firestore';
import './Description.css';
import Header from './Header';
import Footer from './Footer';

// Import necessary functions from Firestore
import { query, where, getDocs, limit, collection } from 'firebase/firestore';

const ProductDetails = () => {
  // State for fetched product data
  const [product, setProduct] = useState(null);
  // For switching main image/category
  const [selectedCategoryIndex, setSelectedCategoryIndex] = useState(0);
  // Variation selections
  const [selectedSize, setSelectedSize] = useState(null);
  const [selectedThickness, setSelectedThickness] = useState(null);
  const [currentPrice, setCurrentPrice] = useState("₹0.00");
  // New state for the tab in second part
  const [activeTab, setActiveTab] = useState("Product Images");

  const collectionName = "products";
  const queryParams = new URLSearchParams(window.location.search);
  const productId = queryParams.get("id");
  const [similarProducts, setSimilarProducts] = useState([]);

  const [showPopup, setShowPopup] = useState(false);
  const [showFullImage, setShowFullImage] = useState(false);

  // Tile modal open state
  const [showTileModal, setShowTileModal] = useState(false);

  // Tile Replacement UI state (preview + inputs)
  const [roomUrl, setRoomUrl] = useState("");
  const [tileUrl, setTileUrl] = useState("");
  const [applyWhere, setApplyWhere] = useState("Floor Only");
  const [previewSrc, setPreviewSrc] = useState(null);
  const [loadingReplace, setLoadingReplace] = useState(false);
  const [replacementImage, setReplacementImage] = useState(null);
const [finish, setFinish] = useState("Matt");

  // User input fields (include tileWidth/tileHeight/tileApply to avoid undefined usage)
  const [bathroomForm, setBathroomForm] = useState({
    length: "",
    width: "",
    height: "",
    vanity: "",
    shower: "",
    tileWidth: "",
    tileHeight: "",
    tileApply: "Floor",
  });

  // Loading + output image
  const [loading3D, setLoading3D] = useState(false);
  const [generatedImage, setGeneratedImage] = useState(null);
  const [last3DPayload, setLast3DPayload] = useState(null);


  useEffect(() => {
    const fetchSimilarProducts = async () => {
      if (!product || !product.space) return;

      // Reference to Firestore collection
      const q = query(
        collection(db, "products"),
        where("space", "==", product.space), // Adjusted to match the category
        where("name", "!=", product.name), // Make sure we don't include the current product
        limit(3) // Limit to 3 similar products
      );

      try {
        const querySnapshot = await getDocs(q);
        const similar = [];
        querySnapshot.forEach((doc) => {
          similar.push({ id: doc.id, ...doc.data() });
        });
        setSimilarProducts(similar);
      } catch (error) {
        console.error("Error fetching similar products:", error);
      }
    };

    if (product) {
      fetchSimilarProducts();
    }
  }, [product]); // Re-run whenever the product data changes

  // Fetch product details from Firestore
  useEffect(() => {
    const fetchProductDetails = async () => {
      if (!productId) return;
      try {
        const docRef = doc(db, collectionName, productId);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          const productData = { product_id: docSnap.id, ...docSnap.data() };
          setProduct(productData);

          // prefill tileUrl if available
          if (productData.tileImage && productData.tileImage.length > 0) {
            setTileUrl(productData.tileImage[0]);
          }

          // Auto-select first available size & thickness if variation exists
          if (productData.variation && productData.variation.length > 0) {
            let sizesSet = new Set();
            productData.variation.forEach(variation => {
              variation.size.forEach(s => sizesSet.add(s.name));
            });
            const sizeArray = Array.from(sizesSet);
            if (sizeArray.length > 0) {
              setSelectedSize(sizeArray[0]);
              let thicknessSet = new Set();
              productData.variation.forEach(variation => {
                variation.size.forEach(s => {
                  if (s.name === sizeArray[0]) {
                    thicknessSet.add(s.thickness || productData.thickness || "Default");
                  }
                });
              });
              const thicknessArray = Array.from(thicknessSet);
              if (thicknessArray.length > 0) {
                setSelectedThickness(thicknessArray[0]);
                updatePrice(sizeArray[0], thicknessArray[0], productData);
              }
            }
          }
        } else {
          console.error("No such document");
        }
      } catch (error) {
        console.error("Error fetching product details:", error);
      }
    };

    fetchProductDetails();
  }, [productId]);

  // Function to update price based on selection
  const updatePrice = (size, thickness, productData) => {
    let price = "₹0.00";
    if (!productData || !productData.variation) {
      setCurrentPrice(price);
      return;
    }
    productData.variation.forEach(variation => {
      variation.size.forEach(s => {
        if (s.name === size && (s.thickness === thickness || !s.thickness)) {
          price = `₹${s.price}`;
        }
      });
    });
    setCurrentPrice(price);
  };

  const handleFormChange = (e) => {
    setBathroomForm({
      ...bathroomForm,
      [e.target.name]: e.target.value
    });
  };

  const handleGenerate3D = async () => {
    if (!product || !product.tileImage || !product.tileImage[0]) {
      alert("Tile image not available.");
      return;
    }

    setLoading3D(true);

   const payload = {
  tileUrl: product.tileImage[0],
  length: bathroomForm.length,
  width: bathroomForm.width,
  height: bathroomForm.height,
  vanity: bathroomForm.vanity,
  shower: bathroomForm.shower,
  tileWidth: bathroomForm.tileWidth,
  tileHeight: bathroomForm.tileHeight,
  tileApply: bathroomForm.tileApply,
};

// store once
setLast3DPayload(payload);

// build formData ONCE
const formData = new FormData();
Object.entries(payload).forEach(([key, value]) => {
  formData.append(key, value);
});


    try {
      const res = await fetch("https://image.klayworld.com/generate-3d-url", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      setGeneratedImage(data.image);
    } catch (err) {
      console.error(err);
      alert("Error generating image");
    }

    setLoading3D(false);
  };

const handleRegenerate3D = async () => {
  if (!product || !product.tileImage?.[0]) return;

  setLoading3D(true);

  const payload = {
    tileUrl: product.tileImage[0],
    length: bathroomForm.length,
    width: bathroomForm.width,
    height: bathroomForm.height,
    vanity: bathroomForm.vanity,
    shower: bathroomForm.shower,
    tileWidth: bathroomForm.tileWidth,
    tileHeight: bathroomForm.tileHeight,
    tileApply: bathroomForm.tileApply,
  };

  setLast3DPayload(payload);

  const formData = new FormData();
  Object.entries(payload).forEach(([k, v]) => formData.append(k, v));

  const res = await fetch("https://image.klayworld.com/generate-3d-url", {
    method: "POST",
    body: formData,
  });

  const data = await res.json();
  setGeneratedImage(data.image);
  setLoading3D(false);
};

const handleDownloadImage = (imageSrc, filename = "image.png") => {
  if (!imageSrc) {
    alert("No image available to download");
    return;
  }

  const link = document.createElement("a");
  link.href = imageSrc;
  link.download = filename;

  // Required for Firefox
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};


  // --- Tile Replacement helpers (frontend) ---
  // NOTE: frontend should call backend which handles Cloudinary & model secrets
const uploadFileToServer = async (file) => {
  if (!file) return null;
  try {
    const fd = new FormData();
    // backend expects field name "file"
    fd.append('file', file);

    const res = await fetch('https://image.klayworld.com/upload_render', {
      method: 'POST',
      body: fd,
    });

    // Read text first (works even if server returns non-json)
    const text = await res.text();

    // Debug logs: status + body
    console.log('Upload response status:', res.status);
    console.log('Upload response body:', text);

    if (!res.ok) {
      // If backend returned JSON error, try to parse it for friendly message
      let msg = `Upload failed (status ${res.status})`;
      try {
        const j = JSON.parse(text);
        msg = j.error || j.detail || j.message || msg;
      } catch (e) {
        // not JSON, keep text
        msg = text || msg;
      }
      // show full message in UI and console
      alert(`Upload error: ${msg}`);
      throw new Error(msg);
    }

    // parse JSON success
    const data = JSON.parse(text);
    if (!data.url) {
      alert('Upload succeeded but no URL returned by server.');
      console.warn('upload: missing url in response', data);
      return null;
    }
    return data.url;
  } catch (err) {
    console.error('Upload error', err);
    alert('File upload failed. See console/network for details.');
    return null;
  }
};



  const handleRoomFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPreviewSrc(URL.createObjectURL(file));
    const uploadedUrl = await uploadFileToServer(file);
    if (uploadedUrl) setRoomUrl(uploadedUrl);
  };

  const handleTileFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPreviewSrc(URL.createObjectURL(file));
    const uploadedUrl = await uploadFileToServer(file);
    if (uploadedUrl) setTileUrl(uploadedUrl);
  };

  const applyTiles = async () => {
    if (!roomUrl || !tileUrl) {
      alert('Please provide both room image URL and tile image URL (paste or upload).');
      return;
    }

  const payload = {
  roomUrl,
  tileUrl,
  applyWhere,
  finish,   // <-- added here
  options: { resolution: '4K', aspect_ratio: '16:9' }
};

try {
  setLoadingReplace(true);
  setReplacementImage(null);

  const res = await fetch('https://image.klayworld.com/apply-tiles', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const txt = await res.text();
    throw new Error(txt || 'Tile replacement failed');
  }

  const data = await res.json();
  if (data.imageUrl) {
    setReplacementImage(data.imageUrl);
    setPreviewSrc(data.imageUrl);
  } else if (data.imageBase64) {
    const uri = `data:image/png;base64,${data.imageBase64}`;
    setReplacementImage(uri);
    setPreviewSrc(uri);
  } else {
    throw new Error('Unexpected response from server');
  }
} catch (err) {
  console.error(err);
  alert('Error applying tiles: ' + err.message);
} finally {
  setLoadingReplace(false);
}
  };
  // Handle size selection
  const handleSizeSelection = (size) => {
    setSelectedSize(size);
    setSelectedThickness(null);
    if (product) {
      let thicknessSet = new Set();
      product.variation.forEach(variation => {
        variation.size.forEach(s => {
          if (s.name === size) {
            thicknessSet.add(s.thickness || product.thickness || "Default");
          }
        });
      });
      const thicknessArray = Array.from(thicknessSet);
      if (thicknessArray.length > 0) {
        setSelectedThickness(thicknessArray[0]);
        updatePrice(size, thicknessArray[0], product);
      }
    }
  };

  // Handle thickness selection
  const handleThicknessSelection = (thickness) => {
    setSelectedThickness(thickness);
    if (product && selectedSize) {
      updatePrice(selectedSize, thickness, product);
    }
  };

  if (!product) {
    return <div>Loading...</div>;
  }

  // Prepare dynamic fields
  const categories = product.category ? Object.values(product.category) : [];
  const productImage = product.image && product.image[selectedCategoryIndex] ? product.image[selectedCategoryIndex] : "placeholder.jpg";
  const spaces = product.space && Array.isArray(product.space) ? product.space : [];
  let sizesSet = new Set();
  product.variation && product.variation.forEach(variation => {
    variation.size.forEach(s => sizesSet.add(s.name));
  });
  const sizesArray = Array.from(sizesSet);
  let thicknessSet = new Set();
  if (product.variation && selectedSize) {
    product.variation.forEach(variation => {
      variation.size.forEach(s => {
        if (s.name === selectedSize) {
          thicknessSet.add(s.thickness || product.thickness || "Default");
        }
      });
    });
  }
  const thicknessArray = Array.from(thicknessSet);

  const handleAddToGallery = () => {
    if (!product.vendor_id || product.vendor_id.length === 0) {
      alert("This product is not available.");
      return;
    }

    // Prepare the product object to store
    const selectedProduct = {
      tileImage: product.tileImage?.[0] || "",
      ratings: product.ratings || "5.0", // default rating if missing
      vendor_id: product.vendor_id,
      name: product.name,
      selectedThickness: selectedThickness,
      space: product.space,
      selectedSize: selectedSize,
      price: currentPrice,
      id: product.product_id,
      sample: false, // ✅ Mark as not a sample
    };

    // Get existing gallery/cart from localStorage
    let galleryCart = JSON.parse(localStorage.getItem("galleryCart")) || [];

    // Optional: Prevent duplicates by checking product ID
    const isAlreadyInCart = galleryCart.some(item => item.id === selectedProduct.id);
    if (isAlreadyInCart) {
      alert("Product is already added to the gallery.");
      return;
    }

    // Add new product to cart
    galleryCart.push(selectedProduct);

    // Save back to localStorage
    localStorage.setItem("galleryCart", JSON.stringify(galleryCart));

    // Show alert
    alert("Product added to gallery!");
  };

  const handleBookSample = () => {
    const selectedProduct = {
      tileImage: product.tileImage?.[0] || "",
      ratings: product.ratings || "5.0",
      vendor_id: product.vendor_id,
      name: product.name,
      selectedThickness: selectedThickness,
      space: product.space,
      selectedSize: selectedSize,
      price: currentPrice,
      id: product.product_id,
      sample: true, // ✅ Mark as sample
    };

    let galleryCart = JSON.parse(localStorage.getItem("galleryCart")) || [];

    const isAlreadyInCart = galleryCart.some(item => item.id === selectedProduct.id && item.sample === true);
    if (isAlreadyInCart) {
      alert("Sample is already booked for this product.");
      return;
    }

    galleryCart.push(selectedProduct);
    localStorage.setItem("galleryCart", JSON.stringify(galleryCart));

    alert("Sample booked successfully!");
  };

  return (
    <>
      <Header />
      <div className="product-container">
        {/* Left: Main Product Image */}
        <div className="product-gallery">
          <img src={productImage} alt="Product" />
        </div>

        {/* Product Thumbnails */}
        <div className="product-thumbnails">
          <div className="small-images">
            {product.image && product.image.map((image, index) => (
              <img
                key={index}
                src={image}
                alt={`Thumbnail ${index + 1}`}
                className={`thumbnail ${selectedCategoryIndex === index ? 'active' : ''}`}
                onClick={() => setSelectedCategoryIndex(index)}
              />
            ))}
          </div>
          <p>
            {product.meta_view ? (
              <a href={product.meta_view} >
                <img src='images/icons/360 png.png' alt="360 View" className='meta_view' />
              </a>
            ) : "-"}
          </p>

          <button
            id="Generate3D"
            onClick={() => setShowPopup(true)}
            style={{ marginTop: "15px", fontSize: "12px", padding: "6px", background: "#000", color: "#fff", borderRadius: "8px" }}
          >
            Generate 3D View
          </button>

          {showPopup && (
            <div className="popup-overlay">
              <div className="popup-box">
                <h3>Enter Bathroom Details</h3>

                <input
                  name="length"
                  placeholder="Length (ft)"
                  onChange={handleFormChange}
                />
                <input
                  name="width"
                  placeholder="Width (ft)"
                  onChange={handleFormChange}
                />
                <input
                  name="height"
                  placeholder="Height (ft)"
                  onChange={handleFormChange}
                />
                <input
                  name="vanity"
                  placeholder="Vanity (e.g. 18 inch wooden)"
                  onChange={handleFormChange}
                />
                <input
                  name="shower"
                  placeholder="Shower Size (e.g. 6ft)"
                  onChange={handleFormChange}
                />
                <input
                  name="tileWidth"
                  placeholder="Tile Width (mm)"
                  onChange={handleFormChange}
                />

                <input
                  name="tileHeight"
                  placeholder="Tile Height (mm)"
                  onChange={handleFormChange}
                />

                <select
                  name="tileApply"
                  onChange={handleFormChange}
                  style={{ padding: "10px", marginTop: "10px", borderRadius: "8px", paddingRight: "40%" }}
                >
                  <option value="Floor">Floor Only</option>
                  <option value="Walls">Walls Only</option>
                  <option value="Both">Both Floor & Walls</option>
                </select>

              <button onClick={handleGenerate3D}>Generate</button>

{generatedImage && (
  <button
    onClick={handleRegenerate3D}
    style={{ marginLeft: "10px" }}
  >
    Regenerate
  </button>
)}

                <button onClick={() => setShowPopup(false)} style={{ marginTop: "10px", marginLeft: "10px" }}>
                  Close
                </button>

                {loading3D && <p>Generating image… please wait</p>}

               {generatedImage && (
  <>
    <img
      src={generatedImage}
      alt="3D Render"
      style={{
        width: "100%",
        marginTop: "15px",
        borderRadius: "10px",
        cursor: "pointer",
      }}
      onClick={() => setShowFullImage(true)}
    />

    <div style={{ display: "flex", gap: "10px", marginTop: "10px" }}>
      <button
        onClick={() =>
          handleDownloadImage(generatedImage, "bathroom-3d-render.png")
        }
      >
        Download
      </button>
    </div>
  </>
)}


              </div>
            </div>
          )}

          {/* Tile Replace button (opens modal) */}
          <button
            id="TileReplace"
            onClick={() => setShowTileModal(true)}
            style={{ marginTop: "15px", fontSize: "12px", padding: "6px", background: "#111", color: "#fff", borderRadius: "8px" }}
          >
            Tile Replace
          </button>

          {/* Tile Replacement Modal */}
        {showTileModal && (
  <div className="popup-overlay">
    <div className="popup-box" style={{ padding: "20px", maxWidth: "420px" }}>
      <h3 style={{ marginBottom: "15px", textAlign: "center" }}>Tile Replacement</h3>

      <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>

        {/* Room URL */}
        <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
          <label style={{ fontWeight: 600, textAlign: "left" }}>Room Image URL</label>
          <input
            type="text"
            value={roomUrl}
            onChange={(e) => setRoomUrl(e.target.value)}
            placeholder="Paste room image URL here"
            style={{ padding: "8px", borderRadius: "6px", border: "1px solid #ccc" }}
          />
          <input type="file" accept="image/*" onChange={handleRoomFileChange} />
        </div>

        {/* Tile URL */}
        <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
          <label style={{ fontWeight: 600, textAlign: "left" }}>Tile Image URL</label>
          <input
            type="text"
            value={tileUrl}
            onChange={(e) => setTileUrl(e.target.value)}
            placeholder="Paste tile image URL here"
            style={{ padding: "8px", borderRadius: "6px", border: "1px solid #ccc" }}
          />
          <input type="file" accept="image/*" onChange={handleTileFileChange} />
        </div>

        {/* Finish */}
        <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
          <label style={{ fontWeight: 600, textAlign: "left" }}>Tile Finish</label>
          <select
            value={finish}
            onChange={(e) => setFinish(e.target.value)}
            style={{ padding: "8px", borderRadius: "6px", border: "1px solid #ccc" }}
          >
            <option value="Matt">Matt</option>
            <option value="Gloss">Gloss</option>
          </select>
        </div>

        {/* Apply Where */}
        <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
          <label style={{ fontWeight: 600, textAlign: "left" }}>Apply On</label>
          <select
            value={applyWhere}
            onChange={(e) => setApplyWhere(e.target.value)}
            style={{ padding: "8px", borderRadius: "6px", border: "1px solid #ccc" }}
          >
            <option>Floor Only</option>
            <option>Walls Only</option>
            <option>Both Floor & Walls</option>
          </select>
        </div>

        {/* Buttons */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            marginTop: "10px",
            gap: "10px",
          }}
        >
          <button
            onClick={applyTiles}
            disabled={loadingReplace}
            style={{
              flex: 1,
              padding: "10px",
              background: "#111",
              color: "#fff",
              borderRadius: "6px",
              border: "none",
              fontSize: "14px",
            }}
          >
            {loadingReplace ? "Processing..." : "Apply"}
          </button>

          <button
            onClick={() => {
              setRoomUrl("");
              setTileUrl("");
              setPreviewSrc(null);
              setReplacementImage(null);
            }}
            style={{
              flex: 1,
              padding: "10px",
              background: "#666",
              color: "#fff",
              borderRadius: "6px",
              border: "none",
              fontSize: "14px",
            }}
          >
            Clear
          </button>

          <button
            onClick={() => setShowTileModal(false)}
            style={{
              padding: "10px 16px",
              background: "#ccc",
              borderRadius: "6px",
              border: "none",
              fontSize: "14px",
              color: "#111",
            }}
          >
            Close
          </button>
        </div>

        {/* Result Image */}
       {replacementImage && (
  <div style={{ marginTop: "16px", textAlign: "center" }}>
    <p style={{ margin: 0, fontWeight: 600 }}>Result</p>

    <img
      src={replacementImage}
      alt="result"
      style={{
        maxWidth: "100%",
        borderRadius: "8px",
        marginTop: "8px",
        cursor: "pointer",
      }}
      onClick={() => setShowFullImage(true)}
    />

    <div style={{ marginTop: "10px" }}>
      <button
        onClick={() =>
          handleDownloadImage(replacementImage, "tile-replacement.png")
        }
      >
        Download
      </button>
    </div>
  </div>
)}

      </div>
    </div>
  </div>
)}

        </div>

        {/* Right: Product Details */}
        <div className="product-details" >
          <p className='header-top'>
            <span style={{ fontstyle: "normal", fontWeight: "700", fontSize: "28px" }}>{product.name || "No Name"}</span>
            <img src='images/icons/image 12.png' alt="wish-icone" className='wish-icone' />
          </p>
          <p className="product-price">
            <span>
              <span style={{ color: "#00BD29", fontFamily: "SF Pro Display", fontWeight: "500", fontstyle: "normal" }}>&#8377; {product.price || "No Price"}  </span>
              <span style={{ fontFamily: "SF Pro Display", fontWeight: "normal" }}>/Sq.Ft</span>
            </span>
            <span style={{ fontFamily: "SF Pro Display", fontSize: "14px" }}>
              (5.0)
              <img src='images/icons/Star 6.png' alt="wish-icone" className='wish-icone' />
            </span>
          </p>
          <div className="Size-container">
            <p ><strong >Category:</strong></p>
            <div id="spaceContainer" className="space-box-container">
              {spaces.length > 0 ? (
                spaces.map((space, index) => (
                  <div key={index} className="text-style">{space}</div>
                ))
              ) : (
                <p>No Space Available</p>
              )}
            </div>
          </div>
          <hr />
          <p className="About">
            <strong>About:</strong><br />
            <span className='text-style'>{product.shortDescription || "-"}</span>
          </p>
          <hr />
          <div className="Size-container" >
            <p><strong>Size:</strong></p>
            <div id="sizeContainer" className="space-box-container">
              {sizesArray.length > 0 ? (
                sizesArray.map((size, index) => (
                  <div
                    key={index}
                    className={`text-style2 ${selectedSize === size ? 'selected' : ''}`}
                    style={{ cursor: "pointer" }}
                    onClick={() => handleSizeSelection(size)}
                  >
                    {size}
                  </div>
                ))
              ) : (
                <p>No Sizes Available</p>
              )}
            </div>
          </div>
          <div className="Thickness-container">
            <div className="Size-container" >
              <p><strong>Thickness:</strong></p>
              <div id="thicknessContainer" className="space-box-container">
                {thicknessArray.length > 0 ? (
                  thicknessArray.map((thickness, index) => (
                    <div
                      key={index}
                      className={`text-style ${selectedThickness === thickness ? 'selected' : ''}`}
                      style={{ cursor: "pointer" }}
                      onClick={() => handleThicknessSelection(thickness)}
                    >
                      {thickness}
                    </div>
                  ))
                ) : (
                  <p>No Thickness Available</p>
                )}
              </div>
            </div>
            <p className='finish' >
              <strong>Finish:</strong> <span className='text-style'>{Array.isArray(product.finish) ? product.finish.join(', ') : (product.finish || "No Finish")}</span>
            </p>
          </div>
          <div className="Size-container">
            <p><strong>Space:</strong></p>
            <div id="categoryContainer">
              {categories.length > 0 ? (
                categories.map((category, index) => (
                  <div
                    key={index}
                    className={`category-button  ${selectedCategoryIndex === index ? 'selected' : ''}`}
                    onClick={() => setSelectedCategoryIndex(index)}
                  >
                    {category}
                  </div>
                ))
              ) : (
                <p>No Categories Available</p>
              )}
            </div>
          </div>

          <p style={{ display: "none" }}><strong>Brand:</strong> <span>{product.Brand || "-"}</span></p>
          <div className="buttons-container">
            <button id="BookNow" onClick={() => handleBookSample(product)}>
              Book a Sample
            </button>

            <button onClick={handleAddToGallery} id="AddToCart">Add to Cart</button>
          </div>
          <button id="buyNow" style={{ display: "none" }} >
            Buy Now - <span id="selectedPrice">{currentPrice}</span>
          </button>
          <div className="product-details-contact" style={{ fontFamily: "SF Pro Display", fontSize: "12px" }}>
            <p style={{ fontWeight: "400", color: "#2F2F2F", fontstyle: "normal", marginLeft: "-5px" }}>Call for Quotation : +91 9871400020</p>
            <div style={{ display: "flex", justifyContent: "space-between", gap: "20px" }}>
              <img src='images/icons/fi_1077042.png' alt="contact-icone" className='contact-icone' />
              <img src='images/icons/fi_739237.png' alt="contact-icone" className='contact-icone' />
              <img src='images/icons/Layer_1.png' alt="contact-icone" className='contact-icone' />
              <img src='images/icons/fi_1384095.png' alt="contact-icone" className='contact-icone' />
            </div>
          </div>
        </div>
      </div>

      {/* Second-part: Tabbed Section */}
      <div className="Second-part">
        <div className="Header-section">
          <span
            className={activeTab === "Product Images" ? "active" : ""}
            onClick={() => setActiveTab("Product Images")}
          >
            Product Images
          </span>
          <span
            className={activeTab === "Technical Info" ? "active" : ""}
            onClick={() => setActiveTab("Technical Info")}
          >
            Technical Info
          </span>
          <span
            className={activeTab === "Review" ? "active" : ""}
            onClick={() => setActiveTab("Review")}
          >
            Review
          </span>
        </div>
        <div className="tab-content">
          {activeTab === "Product Images" && (
            <>
              {product.tileImage && product.tileImage.length > 0 ? (
                <img
                  src={product.tileImage[0]}
                  alt="Tile"
                  className="tab-image"
                  onClick={() => window.location.href = product.tileImage[0]}
                  style={{ cursor: "pointer" }}
                />
              ) : (
                <p>No Tile Image available.</p>
              )}
            </>
          )}

          {activeTab === "Technical Info" && (
            <>
              {product.technicalImage && product.technicalImage.length > 0 ? (
                <img
                  src={product.technicalImage[0]}
                  alt="Technical"
                  className="tab-image-1"
                  onClick={() => window.location.href = product.technicalImage[0]}
                  style={{ cursor: "pointer" }}
                />
              ) : (
                <p>No Technical Info available.</p>
              )}
            </>
          )}
          {activeTab === "Review" && (
            <>
              <form className="review-form">
                <div className="review-form-header">
                  <input type="text" name="name" placeholder="Your Name" />
                  <input type="email" name="email" placeholder="Your Email" />
                </div>
                <div>
                  <textarea className='text-area' name="message" placeholder="Your Review" ></textarea>
                </div>
                <button type="submit">Submit</button>
              </form>
            </>
          )}
        </div>
      </div>

      <div className="similar-products-section">
        <h2 className="similar-products-header">Similar Products</h2>

        {similarProducts && similarProducts.length > 0 ? (
          <div className="similar-products-list">
            {similarProducts.map((product, index) => (
              <div
                key={index}
                className="similar-product-card"
                onClick={() =>
                  (window.location.href = `product-details?id=${product.product_id}`)
                }
              >
                <div className="similar-product-image-wrapper">
                  <img src={product.image} alt={`Product ${index + 1}`} />
                  <button className="wishlist-button">♡</button>
                </div>

                <p className="product-price">
                  <span className="price-green">₹{product.price}</span>
                  <span className="price-unit"> /Sq.ft.</span>
                </p>

                <p className="product-name">{product.name}</p>

                <button className="btn-dark">Buy Now</button>
                <button className="btn-outline" onClick={handleAddToGallery}>Add to Cart</button>
              </div>
            ))}
          </div>
        ) : (
          <p>No similar products available.</p>
        )}
      </div>

      {showFullImage && (
        <div className="fullscreen-overlay" onClick={() => setShowFullImage(false)}>
          <div className="fullscreen-content" onClick={(e) => e.stopPropagation()}>
            <button className="close-fullscreen" onClick={() => setShowFullImage(false)}>✕</button>
            <img src={generatedImage} alt="Full Screen View" className="fullscreen-image" />
          </div>
        </div>
      )}

      <Footer />
    </>
  );
};

export default ProductDetails;

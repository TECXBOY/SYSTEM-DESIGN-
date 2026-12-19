import { BACKEND_URL } from "./config.js";

const allowedTypes = {
  checkin_photo: ["image/jpeg", "image/png", "image/webp"],
  profile_picture: ["image/jpeg", "image/png", "image/webp"],
  report_attachment: ["application/pdf", "image/jpeg", "image/png", "image/webp"]
};
const maximumBytes = 10 * 1024 * 1024;

export async function uploadToCloudinary(file, purpose, accessToken) {
  if (!file || !allowedTypes[purpose]?.includes(file.type)) {
    throw new Error("Choose a supported JPEG, PNG, WebP image or PDF file.");
  }
  if (file.size > maximumBytes) {
    throw new Error("Files must be 10 MB or smaller.");
  }

  let signatureResponse;
  try {
    signatureResponse = await fetch(`${BACKEND_URL.replace(/\/+$/, "")}/media/sign`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ purpose, content_type: file.type })
    });
  } catch {
    const error = new Error("The media service may be waking up or unavailable. Retry in a moment.");
    error.retryable = true;
    throw error;
  }
  const signatureText = await signatureResponse.text();
  let signature;
  try {
    signature = signatureText ? JSON.parse(signatureText) : {};
  } catch {
    if (signatureResponse.status >= 500) {
      const error = new Error("The media service may be waking up or unavailable. Retry in a moment.");
      error.retryable = true;
      throw error;
    }
    throw new Error("The media service returned an invalid signature response.");
  }
  if (!signatureResponse.ok) {
    const detail = typeof signature.detail === "string" ? signature.detail : "A secure upload could not be prepared.";
    const error = new Error(signatureResponse.status >= 500
      ? `The media service may be waking up or unavailable. ${detail} Retry in a moment.`
      : detail);
    error.retryable = signatureResponse.status >= 500;
    throw error;
  }

  const formData = new FormData();
  formData.append("file", file);
  formData.append("api_key", signature.api_key);
  formData.append("timestamp", String(signature.timestamp));
  formData.append("signature", signature.signature);
  formData.append("asset_folder", signature.asset_folder);
  formData.append("public_id", signature.public_id);
  formData.append("upload_preset", signature.upload_preset);
  formData.append("overwrite", signature.overwrite);

  const uploadResponse = await fetch(signature.upload_url, { method: "POST", body: formData });
  const uploadText = await uploadResponse.text();
  let uploaded;
  try {
    uploaded = uploadText ? JSON.parse(uploadText) : {};
  } catch {
    throw new Error("Cloudinary returned an invalid upload response.");
  }
  if (!uploadResponse.ok) {
    const error = new Error(uploaded.error?.message || "The file could not be uploaded.");
    error.retryable = uploadResponse.status >= 500;
    throw error;
  }
  if (typeof uploaded.secure_url !== "string" || !uploaded.secure_url.startsWith("https://res.cloudinary.com/")) {
    throw new Error("Cloudinary did not return a valid secure file URL.");
  }
  return uploaded;
}

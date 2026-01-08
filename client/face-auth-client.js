(function (global) {
  "use strict";

  // Override any of these by defining window.FaceVerifyConfig before this script runs.
  global.FaceVerifyConfig = global.FaceVerifyConfig || {
    brand: "Face Verify App",
    title: "Confirm your identity in seconds.",
    subtitle: "A quick face check to unlock access securely.",
    consentTitle: "Step 1 • Consent",
    consentItems: [
      { title: "Use your camera", desc: "We only send snapshots for verification. No video is stored." },
      { title: "Match your profile", desc: "Keep your face inside the circle for best results." },
      { title: "Confirm access", desc: "We show the decision instantly." },
    ],
    hint: "Align your face inside the ring.",
    loginTabLabel: "Login",
    signupTabLabel: "Sign up",
    authLabel: "Authenticate",
    signupLabel: "Sign up",
    agreeLabel: "Agree",
    quitLabel: "Quit",
    logoutLabel: "Log out",
    welcomeTitle: "Welcome",
    welcomeSub: "Authentication complete.",
    statusIdleLabel: "Camera idle",
    statusLiveLabel: "Camera active",
    colors: {
      accent: "#d07a2d",
      accentDark: "#a8581f",
      ring: "rgba(208, 122, 45, 0.25)",
      ink: "#1c1511",
      muted: "#6b5f57",
      surface: "#ffffff",
      stroke: "#eaded3",
      soft: "#faf3ec",
      success: "#2e9e6b",
    },
  };

  function FaceAuthClient(options) {
    var opts = options || {};
    this.baseUrl = (opts.baseUrl || "").replace(/\/$/, "");
    this.video = opts.video;
    this.canvas = opts.canvas || document.createElement("canvas");
    this.fetchImpl = opts.fetch || global.fetch.bind(global);
    this.stream = null;
  }

  FaceAuthClient.prototype._requireVideo = function () {
    if (!this.video) {
      throw new Error("video element is required");
    }
  };

  FaceAuthClient.prototype.startCamera = async function () {
    this._requireVideo();
    if (this.stream) {
      return this.stream;
    }
    this.stream = await navigator.mediaDevices.getUserMedia({ video: true });
    this.video.srcObject = this.stream;
    await this.video.play();
    return this.stream;
  };

  FaceAuthClient.prototype.stopCamera = function () {
    if (!this.stream) {
      return;
    }
    this.stream.getTracks().forEach(function (track) {
      track.stop();
    });
    this.stream = null;
    if (this.video) {
      this.video.srcObject = null;
    }
  };

  FaceAuthClient.prototype.captureImage = function (quality) {
    this._requireVideo();
    var q = typeof quality === "number" ? quality : 0.9;
    var width = this.video.videoWidth || 640;
    var height = this.video.videoHeight || 480;
    this.canvas.width = width;
    this.canvas.height = height;
    var ctx = this.canvas.getContext("2d");
    ctx.drawImage(this.video, 0, 0, width, height);
    return this.canvas.toDataURL("image/jpeg", q);
  };

  FaceAuthClient.prototype._postJson = async function (path, payload) {
    var response = await this.fetchImpl(this.baseUrl + path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload || {}),
    });
    var data = await response.json();
    if (!response.ok) {
      var err = new Error(data.error || "Request failed");
      err.status = response.status;
      err.payload = data;
      throw err;
    }
    return data;
  };

  FaceAuthClient.prototype.detect = async function (options) {
    var opts = options || {};
    var image = opts.image || this.captureImage(opts.quality);
    return this._postJson("/detect-frame", {
      image: image,
      consent: true,
    });
  };

  FaceAuthClient.prototype.authenticate = async function (options) {
    var opts = options || {};
    var image = opts.image || this.captureImage(opts.quality);
    return this._postJson("/authenticate-frame", {
      image: image,
      consent: true,
    });
  };

  FaceAuthClient.prototype.signup = async function (name, email, options) {
    var opts = options || {};
    var count = typeof opts.count === "number" ? opts.count : 6;
    var intervalMs = typeof opts.intervalMs === "number" ? opts.intervalMs : 300;
    var images = [];

    for (var i = 0; i < count; i += 1) {
      images.push(this.captureImage(opts.quality));
      if (i < count - 1) {
        await new Promise(function (resolve) {
          setTimeout(resolve, intervalMs);
        });
      }
    }

    return this._postJson("/signup-frame", {
      name: name,
      email: email,
      images: images,
      consent: true,
    });
  };

  global.FaceAuthClient = FaceAuthClient;
})(window);

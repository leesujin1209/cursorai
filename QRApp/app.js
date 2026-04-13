(function () {
  const input = document.getElementById("input");
  const size = document.getElementById("size");
  const sizeOut = document.getElementById("sizeOut");
  const btnGen = document.getElementById("btnGen");
  const btnDl = document.getElementById("btnDl");
  const err = document.getElementById("err");
  const qrImg = document.getElementById("qrImg");
  const placeholder = document.getElementById("placeholder");

  let lastDataUrl = "";

  function showError(message) {
    err.textContent = message;
    err.hidden = !message;
  }

  function setPreviewVisible(hasImage) {
    qrImg.hidden = !hasImage;
    placeholder.hidden = hasImage;
    btnDl.disabled = !hasImage;
  }

  size.addEventListener("input", function () {
    sizeOut.textContent = size.value;
  });

  btnGen.addEventListener("click", function () {
    const text = input.value.trim();
    showError("");

    if (!text) {
      showError("내용을 입력해 주세요.");
      setPreviewVisible(false);
      lastDataUrl = "";
      return;
    }

    if (typeof QRCode === "undefined") {
      showError("QR 라이브러리를 불러오지 못했습니다. 인터넷 연결을 확인하세요.");
      return;
    }

    const w = Number(size.value, 10) || 256;

    QRCode.toDataURL(
      text,
      {
        width: w,
        margin: 2,
        color: { dark: "#000000", light: "#ffffff" },
        errorCorrectionLevel: "M",
      },
      function (e, url) {
        if (e) {
          showError("QR을 만들 수 없습니다: " + (e.message || String(e)));
          setPreviewVisible(false);
          lastDataUrl = "";
          return;
        }
        lastDataUrl = url;
        qrImg.src = url;
        qrImg.width = w;
        qrImg.height = w;
        setPreviewVisible(true);
      }
    );
  });

  btnDl.addEventListener("click", function () {
    if (!lastDataUrl) return;
    const a = document.createElement("a");
    a.href = lastDataUrl;
    a.download = "qrcode.png";
    a.rel = "noopener";
    a.click();
  });
})();

const Tesseract = require('tesseract.js');
const sharp = require('sharp');
const { GoogleGenerativeAI } = require("@google/generative-ai");


class CaptchaService {

    async solveCaptchaOCR(base64Image) {
        const base64Data = base64Image.replace(/^data:image\/\w+;base64,/, "");
        const imageBuffer = Buffer.from(base64Data, 'base64');

        // PRE-PROCESSING: Increase contrast and remove noise
        // const processedBuffer = await sharp(imageBuffer)
        //     .grayscale()            // Convert to black and white
        //     .linear(1.5, -0.2)      // Increase contrast (sharpen letters, fade background)
        //     .threshold(160)         // Turn everything into pure black or pure white
        //     .resize(300)            // Upscale slightly (OCR likes bigger letters)
        //     .toBuffer();
        const processedBuffer = await sharp(imageBuffer)
            .grayscale()
            .resize(600) // Even bigger to separate the wavy lines from the letters
            .threshold(140) // Keep it black and white to isolate the thick strokes
            .median(1) // Removes the thin pixel-wide wavy lines
            .toBuffer();

        await sharp(processedBuffer).toFile('debug_captcha.png');

        // OCR with specific Page Segmentation Mode (PSM 8 is for "Single Word")
        const result = await Tesseract.recognize(processedBuffer, 'eng', {
            tessedit_pageseg_mode: '8',
            tessedit_char_whitelist: '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'
        });

        // Clean up: Tesseract sometimes adds spaces or newlines
        const finalCode = result.data.text.replace(/\s/g, '').substring(0, 4);
        console.log(`[OCR] Raw: ${result.data.text.trim()} -> Final: ${finalCode}`);

        return finalCode;
    }



    async solveCaptcha(base64Image) {
        const base64Data = base64Image.replace(/^data:image\/\w+;base64,/, "");
        const imageBuffer = Buffer.from(base64Data, 'base64');


        const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
        const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });


        const processedBuffer = await sharp(imageBuffer)
            .ensureAlpha()
            .grayscale()
            .resize(400) // 400px is the optimal 'glance' size for Gemini 2.5/3
            .modulate({ brightness: 1.2, contrast: 1.5 }) // Make it pop without losing detail
            .toBuffer();

        const processedBase64 = processedBuffer.toString('base64');



        // const prompt = "Read the 4 characters in this captcha image. Return ONLY the 4 characters, no spaces, no explanation.";
        const prompt = `This is a 4-character captcha from a game. 
1. Ignore the thin wavy horizontal lines and any background dots.
2. The characters are strictly numbers (0-9) and letters (A-Z, a-z).
3. Be extremely careful distinguishing between '9' and 'y', 'Z' and 'z', and '0' and 'O'.
4. Return ONLY the 4 characters as a single string.`;
        const image = {
            inlineData: {
                data: processedBase64,
                mimeType: "image/png",
            },
        };

        const result = await model.generateContent([prompt, image]);
        return result.response.text().trim();
    }


}

module.exports = new CaptchaService();
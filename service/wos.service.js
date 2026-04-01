const axios = require('axios');
const crypto = require('crypto');
const Tesseract = require('tesseract.js');


const WOS_ENCRYPT_KEY = "tB87#kPtkxqOS2";

class WOSService {
    // encodeData(data) {
    //     const stringifiedData = {};

    //     for (const key in data) {
    //         // If the value is null or undefined, use an empty string instead of crashing
    //         const value = data[key];
    //         stringifiedData[key] = (value !== null && value !== undefined)
    //             ? value.toString()
    //             : "";

    //         // Log it if something is missing so you can see it in your Oracle console
    //         if (stringifiedData[key] === "") {
    //             console.warn(`[WOSService] Warning: Key "${key}" is missing a value.`);
    //         }
    //     }

    //     const sortedKeys = Object.keys(stringifiedData).sort();
    //     const signString = sortedKeys
    //         .map(key => `${key}=${stringifiedData[key]}`)
    //         .join('&');

    //     const sign = crypto
    //         .createHash('md5')
    //         .update(signString + WOS_ENCRYPT_KEY)
    //         .digest('hex');

    //     return { ...stringifiedData, sign };
    // }

    // NEW: Fetch Captcha before redeeming

    encodeData(data) {
        // 1. Sort keys alphabetically for the HASH: captcha_code, cdk, fid, time
        const sortedKeys = Object.keys(data).sort();

        // 2. Build string: "captcha_code=...&cdk=...&fid=...&time=..."
        const signString = sortedKeys
            .map(key => `${key}=${data[key]}`)
            .join('&');

        // 3. Generate MD5 with the secret salt
        const sign = crypto
            .createHash('md5')
            .update(signString + WOS_ENCRYPT_KEY)
            .digest('hex');

        return { ...data, sign };
    }

    async getCaptcha(loginCookie, playerId) {
        const time = Math.floor(Date.now() / 1000).toString();
        // const payload = this.encodeData({ time });
        // 
        const payload = this.encodeData({
            fid: playerId.toString(),
            time: time
        });

        try {
            const response = await axios.post(
                "https://wos-giftcode-api.centurygame.com/api/captcha",
                new URLSearchParams(payload).toString(),
                {
                    headers: this.getHeaders(),
                    "Cookie": loginCookie,

                }
            );
            // Returns { msg: "success", data: { captcha: "base64...", session_id: "..." } }
            return response.data.data.img;
        } catch (e) { return null; }
    }

    // getHeaders() {
    //     return {
    //         "Content-Type": "application/x-www-form-urlencoded",
    //         "Accept": "application/json, text/plain, */*",
    //         "Accept-Language": "en-US,en;q=0.9",
    //         "Origin": "https://wos-giftcode.centurygame.com",
    //         "Referer": "https://wos-giftcode.centurygame.com/",
    //         // Using a modern Mac-specific User-Agent
    //         "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36",
    //         "Sec-Ch-Ua": '"Chromium";v="123", "Not:A-Brand";v="8"',
    //         "Sec-Ch-Ua-Mobile": "?0",
    //         "Sec-Ch-Ua-Platform": '"macOS"',
    //     };
    // }

    getHeaders() {
        return {
            "Content-Type": "application/x-www-form-urlencoded",
            "Accept": "application/json, text/plain, */*",
            "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36",
            "Origin": "https://wos-giftcode.centurygame.com",
            "Referer": "https://wos-giftcode.centurygame.com/",
        };
    }

    async solveCaptcha(base64Image) {
        // Remove the data:image/png;base64, prefix if it exists
        const base64Data = base64Image.replace(/^data:image\/\w+;base64,/, "");
        const imageBuffer = Buffer.from(base64Data, 'base64');

        const result = await Tesseract.recognize(imageBuffer, 'eng', {
            // Whiteout Survival captchas are usually only numbers/letters
            tessedit_char_whitelist: '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'
        });

        return result.data.text.trim().substring(0, 4);
    }

    async login(playerId) {
        const time = Math.floor(Date.now() / 1000).toString();
        const payload = this.encodeData({
            fid: playerId.toString(),
            time: time
        });

        try {
            const response = await axios({
                method: 'post',
                url: "https://wos-giftcode-api.centurygame.com/api/player",
                data: new URLSearchParams(payload).toString(),
                headers: this.getHeaders(),
                timeout: 15000, // Give it time
            });

            if (response.data.code === 0 || response.data.msg === "success") {
                // Join the cookies into a single string for the next request
                const cookie = response.headers['set-cookie']?.join('; ') ?? '';
                return { success: true, cookie: cookie, data: response.data.data };
            }

            return { success: false, msg: response.data.msg };
        } catch (error) {
            // Detailed error logging
            console.error("Network Error Details:", error.code, error.message);
            return { success: false, msg: "network_error" };
        }
    }

    async claimGiftCode(playerId, giftCode, captchaCode, loginCookie) {
        const time = Math.floor(Date.now() / 1000).toString();

        const dataToEncode = {
            fid: playerId.toString(),
            cdk: giftCode,
            captcha_code: captchaCode,
            time: time,
        };

        const payload = this.encodeData(dataToEncode);

        try {
            const response = await axios.post(
                "https://wos-giftcode-api.centurygame.com/api/gift_code",
                new URLSearchParams(payload).toString(),
                {
                    headers: {
                        ...this.getHeaders(),
                        "Cookie": loginCookie // CRITICAL: The session must be active
                    }
                }
            );

            console.log(`🛑 Result: ${JSON.stringify(response.data)}  ${playerId}  ${giftCode} 🛑`);

            return response.data;
        } catch (error) {
            return { msg: "network_error" };
        }
    }

}

module.exports = new WOSService();
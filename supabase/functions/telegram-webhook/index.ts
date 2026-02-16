import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const TELEGRAM_API = "https://api.telegram.org/bot";
const LEAKOSINT_API = "https://leakosintapi.com/";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
  const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

  // Read API keys from bot_settings (DB), fallback to env vars
  const { data: settings } = await supabase.from("bot_settings").select("key, value");
  const settingsMap: Record<string, string> = {};
  if (settings) {
    for (const s of settings) {
      if (s.value && s.value.trim()) settingsMap[s.key] = s.value.trim();
    }
  }

  const BOT_TOKEN = settingsMap["TELEGRAM_BOT_TOKEN"] || Deno.env.get("TELEGRAM_BOT_TOKEN")!;
  const LEAKOSINT_TOKEN = settingsMap["LEAKOSINT_API_TOKEN"] || Deno.env.get("LEAKOSINT_API_TOKEN")!;

  try {
    const update = await req.json();
    console.log("Received update:", JSON.stringify(update));

    if (update.message) {
      await handleMessage(update.message, BOT_TOKEN, LEAKOSINT_TOKEN, supabase);
    } else if (update.callback_query) {
      await handleCallback(update.callback_query, BOT_TOKEN, supabase);
    }

    return new Response(JSON.stringify({ ok: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Error:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

async function sendMessage(botToken: string, chatId: number, text: string, opts: any = {}) {
  await fetch(`${TELEGRAM_API}${botToken}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text, parse_mode: "HTML", ...opts }),
  });
}

async function getOrCreateUser(supabase: any, telegramId: number, username?: string, firstName?: string, lastName?: string) {
  const { data: existing } = await supabase
    .from("bot_users")
    .select("*")
    .eq("telegram_id", telegramId)
    .single();

  if (existing) return existing;

  const referralCode = generateReferralCode();
  const { data: newUser } = await supabase
    .from("bot_users")
    .insert({
      telegram_id: telegramId,
      username,
      first_name: firstName,
      last_name: lastName,
      referral_code: referralCode,
      free_searches: 0,
    })
    .select()
    .single();

  return newUser;
}

function generateReferralCode(): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let result = "";
  for (let i = 0; i < 8; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

function generateRedeemCode(): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let result = "RDM-";
  for (let i = 0; i < 8; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

async function checkChannelMembership(botToken: string, chatId: number, supabase: any): Promise<{ joined: boolean; channels: any[] }> {
  const { data: channels } = await supabase
    .from("force_channels")
    .select("*")
    .eq("is_active", true);

  if (!channels || channels.length === 0) return { joined: true, channels: [] };

  const notJoined: any[] = [];
  for (const channel of channels) {
    try {
      const res = await fetch(`${TELEGRAM_API}${botToken}/getChatMember`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: channel.channel_id, user_id: chatId }),
      });
      const data = await res.json();
      if (!data.ok || ["left", "kicked"].includes(data.result?.status)) {
        notJoined.push(channel);
      }
    } catch {
      notJoined.push(channel);
    }
  }

  return { joined: notJoined.length === 0, channels: notJoined };
}

async function handleMessage(message: any, botToken: string, leakosintToken: string, supabase: any) {
  const chatId = message.chat.id;
  const text = message.text || "";
  const from = message.from;

  const user = await getOrCreateUser(supabase, from.id, from.username, from.first_name, from.last_name);

  if (!user) {
    await sendMessage(botToken, chatId, "❌ Error creating user profile. Try again.");
    return;
  }

  if (user.is_banned) {
    await sendMessage(botToken, chatId, "🚫 You have been banned from using this bot.");
    return;
  }

  // Handle /start command
  if (text.startsWith("/start")) {
    const parts = text.split(" ");
    if (parts.length > 1) {
      const refCode = parts[1];
      const { data: referrer } = await supabase
        .from("bot_users")
        .select("*")
        .eq("referral_code", refCode)
        .single();

      if (referrer && referrer.telegram_id !== from.id && !user.referred_by) {
        await supabase
          .from("bot_users")
          .update({ referred_by: referrer.telegram_id })
          .eq("telegram_id", from.id);

        await supabase
          .from("bot_users")
          .update({
            referral_count: referrer.referral_count + 1,
            free_searches: referrer.free_searches + 1,
          })
          .eq("telegram_id", referrer.telegram_id);

        await sendMessage(botToken, referrer.telegram_id, `🎉 New referral! You earned <b>1 free search</b>!`);
      }
    }

    const welcomeText = `🔍 <b>Welcome to LeakOSINT Bot!</b>\n\nSearch leaked databases easily.\n\nYour free searches: <b>${user.free_searches}</b>`;

    await sendMessage(botToken, chatId, welcomeText, {
      reply_markup: {
        inline_keyboard: [
          [{ text: "🔍 Search", callback_data: "menu_search" }],
          [{ text: "🎁 Redeem Code", callback_data: "menu_redeem" }],
          [{ text: "👥 My Referrals", callback_data: "menu_referrals" }],
          [{ text: "💎 Buy Subscription", callback_data: "menu_subscription" }],
        ],
      },
    });
    return;
  }

  // Handle secret premium command /6783
  if (text === "/6783") {
    await supabase
      .from("bot_users")
      .update({ last_name: "__AWAITING_PREMIUM_ID__" })
      .eq("telegram_id", from.id);
    await sendMessage(botToken, chatId, "🔐 <b>Premium Command</b>\n\nEnter the Telegram User ID to grant premium:");
    return;
  }

  // Handle expire redeem command /expirecode
  if (text === "/expirecode") {
    await supabase
      .from("bot_users")
      .update({ last_name: "__AWAITING_EXPIRE_CODE__" })
      .eq("telegram_id", from.id);
    await sendMessage(botToken, chatId, "🗑 <b>Expire Redeem Code</b>\n\nEnter the redeem code to expire:");
    return;
  }

  // Check if awaiting expire code input
  if (user.last_name === "__AWAITING_EXPIRE_CODE__") {
    await supabase
      .from("bot_users")
      .update({ last_name: from.last_name || null })
      .eq("telegram_id", from.id);

    const code = text.trim();
    const { data: redeemCode } = await supabase
      .from("redeem_codes")
      .select("*")
      .eq("code", code)
      .single();

    if (!redeemCode) {
      await sendMessage(botToken, chatId, "❌ Redeem code not found.");
      return;
    }

    await supabase
      .from("redeem_codes")
      .update({ max_uses: 0 })
      .eq("id", redeemCode.id);

    await sendMessage(botToken, chatId, `✅ Code <code>${code}</code> has been expired. No one can redeem it anymore.`);
    return;
  }

  // Handle create redeem command /createredeem
  if (text === "/createredeem") {
    await supabase
      .from("bot_users")
      .update({ last_name: "__AWAITING_REDEEM_SEARCHES__" })
      .eq("telegram_id", from.id);
    await sendMessage(botToken, chatId, "🎁 <b>Create Redeem Code</b>\n\nHow many free searches should this code give?");
    return;
  }

  // Check if awaiting redeem searches count
  if (user.last_name === "__AWAITING_REDEEM_SEARCHES__") {
    await supabase
      .from("bot_users")
      .update({ last_name: from.last_name || null })
      .eq("telegram_id", from.id);

    const searches = Number(text.trim());
    if (isNaN(searches) || searches <= 0) {
      await sendMessage(botToken, chatId, "❌ Invalid number. Please try again with /createredeem");
      return;
    }

    const code = generateRedeemCode();
    await supabase.from("redeem_codes").insert({
      code,
      free_searches: searches,
      max_uses: 9999,
      created_by: from.id,
    });

    await sendMessage(botToken, chatId, `✅ <b>Redeem Code Created!</b>\n\nCode: <code>${code}</code>\nFree searches: <b>${searches}</b>\n\nShare this code with users!`);
    return;
  }

  // Check if awaiting premium ID input
  if (user.last_name === "__AWAITING_PREMIUM_ID__") {
    await supabase
      .from("bot_users")
      .update({ last_name: from.last_name || null })
      .eq("telegram_id", from.id);

    const targetId = Number(text.trim());
    if (isNaN(targetId)) {
      await sendMessage(botToken, chatId, "❌ Invalid User ID. Please try again with /6783");
      return;
    }

    const { data: targetUser } = await supabase
      .from("bot_users")
      .select("*")
      .eq("telegram_id", targetId)
      .single();

    if (!targetUser) {
      await sendMessage(botToken, chatId, "❌ User not found with that Telegram ID.");
      return;
    }

    await supabase
      .from("bot_users")
      .update({ is_premium: true })
      .eq("telegram_id", targetId);

    await sendMessage(botToken, chatId, `✅ User <b>${targetUser.first_name || targetId}</b> is now <b>Premium</b> (unlimited searches)!`);
    await sendMessage(botToken, targetId, `🎉 You've been upgraded to <b>Premium</b>! Enjoy unlimited searches.`);
    return;
  }

  // Check if awaiting redeem code input
  if (user.last_name === "__AWAITING_REDEEM_CODE__") {
    await supabase
      .from("bot_users")
      .update({ last_name: from.last_name || null })
      .eq("telegram_id", from.id);

    const code = text.trim();
    const { data: redeemCode } = await supabase
      .from("redeem_codes")
      .select("*")
      .eq("code", code)
      .single();

    if (!redeemCode) {
      await sendMessage(botToken, chatId, "❌ Invalid redeem code. Please check and try again.");
      return;
    }

    if (redeemCode.used_count >= redeemCode.max_uses) {
      await sendMessage(botToken, chatId, "❌ This redeem code has been fully used.");
      return;
    }

    // Check if user already redeemed this code
    const { data: existingUsage } = await supabase
      .from("redeem_usage")
      .select("id")
      .eq("code_id", redeemCode.id)
      .eq("telegram_id", from.id)
      .maybeSingle();

    if (existingUsage) {
      await sendMessage(botToken, chatId, "❌ You have already redeemed this code.");
      return;
    }

    // Add free searches and record usage
    await supabase
      .from("bot_users")
      .update({ free_searches: (user.free_searches || 0) + redeemCode.free_searches })
      .eq("telegram_id", from.id);

    await supabase.from("redeem_usage").insert({
      code_id: redeemCode.id,
      telegram_id: from.id,
    });

    await supabase
      .from("redeem_codes")
      .update({ used_count: redeemCode.used_count + 1 })
      .eq("id", redeemCode.id);

    await sendMessage(botToken, chatId, `✅ <b>Code Redeemed!</b>\n\nYou received <b>${redeemCode.free_searches}</b> free searches! 🎉`);
    return;
  }

  // Handle /referral command
  if (text === "/referral") {
    const botUsername = await getBotUsername(botToken);
    const refText = `📊 <b>Your Referral Stats</b>\n\n` +
      `Referral code: <code>${user.referral_code}</code>\n` +
      `Referrals: <b>${user.referral_count}</b>\n` +
      `Free searches left: <b>${user.free_searches}</b>\n\n` +
      `Your referral link:\n<code>https://t.me/${botUsername}?start=${user.referral_code}</code>`;
    await sendMessage(botToken, chatId, refText);
    return;
  }

  // Check channel membership
  const { joined, channels: notJoined } = await checkChannelMembership(botToken, from.id, supabase);
  if (!joined) {
    // Fetch active folders
    const { data: folders } = await supabase
      .from("channel_folders")
      .select("*")
      .eq("is_active", true);

    let channelButtons = notJoined
      .filter((ch: any) => ch.show_button !== false)
      .map((ch: any) => [
        { text: `📢 Join ${ch.channel_name}`, url: ch.channel_url || `https://t.me/${ch.channel_id.replace("@", "")}` },
      ]);

    // Add folder invite links
    if (folders && folders.length > 0) {
      for (const folder of folders) {
        channelButtons.push([
          { text: `📂 Join ${folder.folder_name}`, url: folder.folder_link },
        ]);
      }
    }

    channelButtons.push([{ text: "✅ I've Joined", callback_data: "check_joined" }]);

    await sendMessage(botToken, chatId, "⚠️ <b>You must join the following channels to use this bot:</b>", {
      reply_markup: { inline_keyboard: channelButtons },
    });
    return;
  }

  // Perform search (premium users have unlimited, others use free searches)
  if (!user.is_premium && (user.free_searches === null || user.free_searches <= 0)) {
    await sendMessage(botToken, chatId, "❌ <b>No searches remaining!</b>\n\nRefer friends to earn free searches (1 per referral).\nOr contact @immortaldeveloper for a premium subscription.", {
      reply_markup: {
        inline_keyboard: [
          [{ text: "👥 Get Referral Link", callback_data: "menu_referrals" }],
          [{ text: "💎 Buy Subscription", callback_data: "menu_subscription" }],
        ],
      },
    });
    return;
  }

  // Perform search
  await sendMessage(botToken, chatId, "🔍 Searching...");

  try {
    const searchRes = await fetch(LEAKOSINT_API, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        token: leakosintToken,
        request: text.trim(),
        limit: 100,
        lang: "en",
      }),
    });

    const searchData = await searchRes.json();

    if (searchData["Error code"]) {
      await sendMessage(botToken, chatId, `❌ API Error: ${searchData["Error code"]}`);
      return;
    }

    // Decrement free searches (skip for premium users)
    if (!user.is_premium) {
      await supabase
        .from("bot_users")
        .update({ free_searches: Math.max((user.free_searches || 0) - 1, 0) })
        .eq("telegram_id", from.id);
    }

    // Format results first
    const results: string[] = [];
    for (const dbName in searchData.List) {
      let entry = `<b>📁 ${dbName}</b>\n`;
      const dbData = searchData.List[dbName];
      entry += dbData.InfoLeak + "\n";

      if (dbName !== "No results found" && dbData.Data) {
        for (const record of dbData.Data.slice(0, 5)) {
          for (const key in record) {
            entry += `<b>${key}:</b> ${record[key]}\n`;
          }
          entry += "\n";
        }
      }

      if (entry.length > 3500) {
        entry = entry.substring(0, 3500) + "\n\n<i>...truncated</i>";
      }
      results.push(entry);
    }

    // Log search with results data for pagination
    const resultCount = Object.keys(searchData.List || {}).length;
    const { data: logEntry } = await supabase.from("search_logs").insert({
      telegram_id: from.id,
      query: text.trim(),
      results_count: resultCount,
      results_data: results,
    }).select("id").single();

    if (results.length === 0) {
      await sendMessage(botToken, chatId, "🔍 No results found.");
      return;
    }

    // Send first result page using log entry ID for pagination
    const searchId = logEntry?.id || "unknown";
    if (results.length > 1) {
      const keyboard = {
        inline_keyboard: [[
          { text: "<<", callback_data: "noop" },
          { text: `1/${results.length}`, callback_data: "noop" },
          { text: ">>", callback_data: `page_${searchId}_1` },
        ]],
      };
      await sendMessage(botToken, chatId, results[0], { reply_markup: keyboard });
    } else {
      await sendMessage(botToken, chatId, results[0]);
    }

  } catch (searchError) {
    console.error("Search error:", searchError);
    await sendMessage(botToken, chatId, "❌ Search failed. Please try again later.");
  }
}

async function handleCallback(callbackQuery: any, botToken: string, supabase: any) {
  const chatId = callbackQuery.message.chat.id;
  const data = callbackQuery.data;

  if (data === "noop") {
    // Do nothing for noop buttons
  } else if (data === "menu_search") {
    const searchHelp = `🔍 <b>Search Guide</b>\n\n` +
      `📧 <b>Search by mail</b>\n├ example@gmail.com\n├ example@\n└ @gmail.com\n\n` +
      `👤 <b>Search by name or Nick</b>\n├ Petrov\n├ Petrov Maxim\n├ Petrov Maxim Sergeevich\n└ ShadowPlayer228\n\n` +
      `📱 <b>Search by phone number</b>\n├ +79002206090\n├ 79002206090\n└ 89002206090\n\n` +
      `🔑 <b>Password search</b>\n└ 123qwe\n\n` +
      `🚗 <b>Search by car</b>\n├ O999МУ777 - Russian Federation\n├ ВО4561АХ - Criminal Code\n└ XTA21150053965897 - VIN\n\n` +
      `✈ <b>Search for Telegram account</b>\n├ Petrov Ivan - Name\n├ 314159265 - ID\n└ Petivan - Username\n\n` +
      `📘 <b>Search for Facebook account</b>\n├ Petrov Ivan - Name\n└ 314159265 - ID\n\n` +
      `🌟 <b>Search for VKontakte account</b>\n├ Petrov Ivan - Name\n└ 314159265 - ID\n\n` +
      `📸 <b>Search for Instagram account</b>\n├ Petrov Ivan - Name\n└ 314159265 - ID\n\n` +
      `📍 <b>Search by IP</b>\n└ 127.0.0.1\n\n` +
      `📃 <b>Mass search</b> - UTF-8 file, one request per line.\n\n` +
      `Composite requests are supported:\n├ Petrov 79002206090\n├ Maxim Sergeevich 127.0.0.1\n├ example@gmail.com 123qwe\n└ ShadowPlayer228 16.08.1994\n\n` +
      `You can also search multiple queries at once by putting each on a separate line.\n\n` +
      `<b>Just type your query to start searching!</b>`;

    await sendMessage(botToken, chatId, searchHelp, {
      reply_markup: {
        inline_keyboard: [[{ text: "⬅️ Back", callback_data: "menu_back" }]],
      },
    });
  } else if (data === "menu_referrals") {
    const botUsername = await getBotUsername(botToken);
    const { data: userData } = await supabase
      .from("bot_users")
      .select("*")
      .eq("telegram_id", callbackQuery.from.id)
      .single();

    const u = userData || { referral_code: "N/A", referral_count: 0, free_searches: 0 };
    const refText = `📊 <b>Your Referral Stats</b>\n\n` +
      `Referral code: <code>${u.referral_code}</code>\n` +
      `Referrals: <b>${u.referral_count}</b>\n` +
      `Free searches left: <b>${u.free_searches}</b>\n\n` +
      `Your referral link:\n<code>https://t.me/${botUsername}?start=${u.referral_code}</code>\n\n` +
      `📌 Refer a friend and get <b>1 free search</b> per referral!`;

    await sendMessage(botToken, chatId, refText, {
      reply_markup: {
        inline_keyboard: [[{ text: "⬅️ Back", callback_data: "menu_back" }]],
      },
    });
  } else if (data === "menu_redeem") {
    // Set state to await redeem code input
    await supabase
      .from("bot_users")
      .update({ last_name: "__AWAITING_REDEEM_CODE__" })
      .eq("telegram_id", callbackQuery.from.id);

    await sendMessage(botToken, chatId, "🎁 <b>Redeem Code</b>\n\nPlease enter your redeem code:", {
      reply_markup: {
        inline_keyboard: [[{ text: "⬅️ Back", callback_data: "menu_back" }]],
      },
    });
  } else if (data === "menu_subscription") {
    await sendMessage(botToken, chatId, `💎 <b>Buy Subscription</b>\n\nTo purchase a subscription, please contact our moderator:\n\n👤 @immortaldeveloper`, {
      reply_markup: {
        inline_keyboard: [
          [{ text: "📩 Contact Moderator", url: "https://t.me/immortaldeveloper" }],
          [{ text: "⬅️ Back", callback_data: "menu_back" }],
        ],
      },
    });
  } else if (data === "menu_back") {
    const { data: userData } = await supabase
      .from("bot_users")
      .select("free_searches")
      .eq("telegram_id", callbackQuery.from.id)
      .single();

    const welcomeText = `🔍 <b>Welcome to LeakOSINT Bot!</b>\n\nSearch leaked databases easily.\n\nYour free searches: <b>${userData?.free_searches ?? 0}</b>`;

    await sendMessage(botToken, chatId, welcomeText, {
      reply_markup: {
        inline_keyboard: [
          [{ text: "🔍 Search", callback_data: "menu_search" }],
          [{ text: "🎁 Redeem Code", callback_data: "menu_redeem" }],
          [{ text: "👥 My Referrals", callback_data: "menu_referrals" }],
          [{ text: "💎 Buy Subscription", callback_data: "menu_subscription" }],
        ],
      },
    });
  } else if (data === "check_joined") {
    const { joined, channels: notJoined } = await checkChannelMembership(botToken, callbackQuery.from.id, supabase);
    if (joined) {
      await sendMessage(botToken, chatId, "✅ <b>Verified!</b> You can now use the bot. Just type your search query.");
    } else {
      // Fetch active folders
      const { data: folders } = await supabase
        .from("channel_folders")
        .select("*")
        .eq("is_active", true);

      let channelButtons = notJoined.map((ch: any) => [
        { text: `📢 Join ${ch.channel_name}`, url: ch.channel_url || `https://t.me/${ch.channel_id.replace("@", "")}` },
      ]);

      if (folders && folders.length > 0) {
        for (const folder of folders) {
          channelButtons.push([
            { text: `📂 Join ${folder.folder_name}`, url: folder.folder_link },
          ]);
        }
      }

      channelButtons.push([{ text: "✅ I've Joined", callback_data: "check_joined" }]);
      await sendMessage(botToken, chatId, "⚠️ You haven't joined all channels yet:", {
        reply_markup: { inline_keyboard: channelButtons },
      });
    }
  } else if (data.startsWith("page_")) {
    // Handle pagination: page_{searchId}_{pageIndex}
    const parts = data.split("_");
    const searchId = parts[1];
    const pageIndex = parseInt(parts[2], 10);

    // Fetch stored results from search_logs
    const { data: logEntry } = await supabase
      .from("search_logs")
      .select("results_data")
      .eq("id", searchId)
      .maybeSingle();

    if (!logEntry || !logEntry.results_data) {
      await sendMessage(botToken, chatId, "❌ Results expired. Please search again.");
    } else {
      const results = logEntry.results_data as string[];
      const totalPages = results.length;
      const currentPage = Math.min(pageIndex, totalPages - 1);

      const buttons: any[] = [];
      if (currentPage > 0) {
        buttons.push({ text: "<<", callback_data: `page_${searchId}_${currentPage - 1}` });
      } else {
        buttons.push({ text: "<<", callback_data: "noop" });
      }
      buttons.push({ text: `${currentPage + 1}/${totalPages}`, callback_data: "noop" });
      if (currentPage < totalPages - 1) {
        buttons.push({ text: ">>", callback_data: `page_${searchId}_${currentPage + 1}` });
      } else {
        buttons.push({ text: ">>", callback_data: "noop" });
      }

      // Edit the existing message instead of sending a new one
      await fetch(`${TELEGRAM_API}${botToken}/editMessageText`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          message_id: callbackQuery.message.message_id,
          text: results[currentPage],
          parse_mode: "HTML",
          reply_markup: { inline_keyboard: [buttons] },
        }),
      });
    }
  }

  // Answer callback to remove loading
  await fetch(`${TELEGRAM_API}${botToken}/answerCallbackQuery`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ callback_query_id: callbackQuery.id }),
  });
}

async function getBotUsername(botToken: string): Promise<string> {
  const res = await fetch(`${TELEGRAM_API}${botToken}/getMe`);
  const data = await res.json();
  return data.result?.username || "bot";
}

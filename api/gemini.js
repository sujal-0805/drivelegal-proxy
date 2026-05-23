// DriveLegal - Gemini API Proxy
// Deploy on Vercel - keeps API key safe
// Your Flutter app calls this instead of Gemini directly

export default async function handler(req, res) {

  // Only allow POST requests
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // Allow requests from anywhere (CORS)
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  try {
    // Get data from Flutter app
    const { 
      message,      // User's question
      context,      // Current zone + route info
      history,      // Chat history
      language,     // User's language
    } = req.body;

    // API key stored safely in Vercel
    // Never sent to Flutter app
    const API_KEY = process.env.GEMINI_API_KEY;

    if (!API_KEY) {
      return res.status(500).json({ 
        error: 'API key not configured' 
      });
    }

    // Build messages with history
    const messages = [
      // Add chat history if exists
      ...(history || []).map(h => ({
        role: h.role,
        parts: [{ text: h.text }]
      })),
      // Add current message with context
      {
        role: 'user',
        parts: [{ 
          text: `${context || ''}\n\nUser: ${message}` 
        }]
      }
    ];

    // Call Gemini API with secret key
    const geminiResponse = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${API_KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: messages,
          generationConfig: {
            maxOutputTokens: 200,
            temperature: 0.3,
          }
        })
      }
    );

    if (!geminiResponse.ok) {
      const error = await geminiResponse.json();
      return res.status(geminiResponse.status).json({ 
        error: 'Gemini API error',
        details: error 
      });
    }

    const data = await geminiResponse.json();

    // Extract answer
    const answer = data?.candidates?.[0]
      ?.content?.parts?.[0]?.text 
      || 'I could not find information on that.';

    // Send clean answer back to Flutter app
    return res.status(200).json({ answer });

  } catch (error) {
    console.error('Proxy error:', error);
    return res.status(500).json({ 
      error: 'Server error. Please try again.' 
    });
  }
}

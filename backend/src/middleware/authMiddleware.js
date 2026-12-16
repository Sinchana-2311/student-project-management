import { isSupabaseConfigured } from '../config/env.js';
import { supabaseAdmin } from '../config/supabase.js';
import { dataService } from '../services/dataService.js';
import { parseCookies, SESSION_COOKIE_NAME, verifyAccessToken } from '../utils/authTokens.js';
import { AppError } from '../utils/errors.js';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function verifyCsrfOnCookieMutation(req) {
  if (!MUTATING_METHODS.has(req.method)) return true;
  if (req.headers['x-requested-with'] === 'XMLHttpRequest') return true;
  const origin = req.headers.origin;
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) return true;
    } catch {
      return false;
    }
  }
  return false;
}

export async function extractSessionUser(req) {
  const authHeader = req.headers.authorization || '';
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const cookies = parseCookies(req.headers.cookie || '');
  const cookieToken = cookies[SESSION_COOKIE_NAME] || '';
  const usedCookie = !bearerToken && Boolean(cookieToken);
  const token = bearerToken || cookieToken;

  if (!token) {
    return { user: null, token: null, usedCookie: false };
  }

  if (usedCookie && !verifyCsrfOnCookieMutation(req)) {
    throw new AppError('Missing CSRF verification header for cookie-authenticated request.', 403);
  }

  if (isSupabaseConfigured && supabaseAdmin) {
    const { data, error } = await supabaseAdmin.auth.getUser(token);
    if (error || !data?.user) {
      return { user: null, token: null, usedCookie };
    }
    const profile = await dataService.getProfileById(data.user.id);
    if (!profile || profile.status === 'inactive') {
      return { user: null, token: null, usedCookie };
    }
    return { user: profile, token, usedCookie };
  }

  const decoded = verifyAccessToken(token);
  if (!decoded?.sub) {
    return { user: null, token: null, usedCookie };
  }
  const profile = await dataService.getProfileById(decoded.sub);
  if (!profile || profile.status === 'inactive') {
    return { user: null, token: null, usedCookie };
  }
  return { user: profile, token, usedCookie };
}

export async function authenticate(req, _res, next) {
  try {
    const { user, token } = await extractSessionUser(req);
    if (!user) {
      return next(new AppError('Authentication required. Please sign in.', 401));
    }
    req.user = user;
    req.accessToken = token;
    return next();
  } catch (err) {
    return next(err);
  }
}

export function authorizeRoles(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required.', 401));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError('Access denied. You do not have permission to perform this action.', 403)
      );
    }
    return next();
  };
}

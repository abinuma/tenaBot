import apiClient from '../apiClient.js';
import { t } from '../i18n/index.js';
import { getChatSession, updateChatSession } from '../session/chatSession.js';

let renderLocation;

export function registerCategoryLocationRenderer(renderer) {
  renderLocation = renderer;
}

export function categoryNavigationPath(ctx) {
  const session = getChatSession(ctx.chat?.id) ?? {};
  if (Array.isArray(session.navigationPath)) return session.navigationPath;
  return session.currentCategoryId ? [session.currentCategoryId] : [];
}

export function clearCategoryNavigation(ctx) {
  updateChatSession(ctx.chat?.id, {
    navigationPath: [],
    currentCategoryId: null,
    categoryId: null,
    topicName: null,
    contentPage: null,
    contentById: {},
  });
}

function clearArticleContext() {
  return { categoryId: null, topicName: null, contentPage: null, contentById: {} };
}

/** Keep only the category path the user actually followed, never a sibling branch. */
export function rememberCategoryLocation(ctx, categories, categoryId) {
  const category = categories.find(item => item.id === categoryId);
  if (!category) return;

  const previousPath = categoryNavigationPath(ctx);
  const existingIndex = previousPath.lastIndexOf(categoryId);
  if (existingIndex >= 0) {
    updateChatSession(ctx.chat?.id, {
      navigationPath: previousPath.slice(0, existingIndex + 1),
      currentCategoryId: categoryId,
      ...clearArticleContext(),
    });
    return;
  }

  if (category.parentCategoryId && previousPath.at(-1) === category.parentCategoryId) {
    updateChatSession(ctx.chat?.id, {
      navigationPath: [...previousPath, categoryId],
      currentCategoryId: categoryId,
      ...clearArticleContext(),
    });
    return;
  }

  // Reconstruct as much of the ancestor chain as this language exposes. If the
  // immediate parent has no translation, retain the previously visited prefix.
  const byId = new Map(categories.map(item => [item.id, item]));
  const reversed = [category.id];
  let parentId = category.parentCategoryId;
  while (parentId && byId.has(parentId)) {
    reversed.push(parentId);
    parentId = byId.get(parentId).parentCategoryId;
  }
  const reconstructed = reversed.reverse();
  if (category.parentCategoryId && previousPath.at(-1) === category.parentCategoryId) {
    reconstructed.unshift(...previousPath);
  } else if (category.parentCategoryId && previousPath.includes(category.parentCategoryId)) {
    const parentIndex = previousPath.lastIndexOf(category.parentCategoryId);
    reconstructed.unshift(...previousPath.slice(0, parentIndex + 1));
  }
  updateChatSession(ctx.chat?.id, {
    navigationPath: [...new Set(reconstructed)],
    currentCategoryId: categoryId,
    ...clearArticleContext(),
  });
}

/** Re-evaluate the active point and then its visited ancestors after a preference change. */
export async function refreshCategoryLocation(
  ctx,
  langCode,
  previousPath = categoryNavigationPath(ctx),
  { showRoot = false, includeWelcome = true } = {}
) {
  const path = previousPath;
  updateChatSession(ctx.chat?.id, {
    browsingLanguageOverride: null,
    contentById: {},
    categoryId: null,
    topicName: null,
    contentPage: null,
  });
  if (path.length === 0) {
    if (showRoot && renderLocation) {
      await renderLocation(ctx, null, langCode, { includeWelcome });
    }
    return Boolean(showRoot && renderLocation);
  }

  const categories = await apiClient.listCategories(langCode, ctx.state.telegramChatId);
  let matchIndex = -1;
  for (let index = path.length - 1; index >= 0; index--) {
    if (categories.some(category => category.id === path[index])) {
      matchIndex = index;
      break;
    }
  }

  // Article callbacks from the old profile or language must no longer read from
  // the previous list's in-memory cache.
  if (matchIndex >= 0) {
    const nearestCategoryId = path[matchIndex];
    const moved = nearestCategoryId !== path.at(-1);
    updateChatSession(ctx.chat?.id, {
      navigationPath: path.slice(0, matchIndex + 1),
      currentCategoryId: nearestCategoryId,
    });
    if (moved) await ctx.reply(t(langCode, 'content.navigationMoved'));
    if (renderLocation) await renderLocation(ctx, nearestCategoryId, langCode);
    return true;
  }

  clearCategoryNavigation(ctx);
  await ctx.reply(t(langCode, 'content.navigationReturnedToRoots'));
  if (renderLocation) await renderLocation(ctx, null, langCode, { includeWelcome });
  return true;
}

// What replaces each name that came from Vue, Nuxt, VueUse, Pinia and the UI library: [module, name there].
const CORE = '@angular/core'
const table = (module, names) => names.split(/\s+/).filter(Boolean).map((entry) => {
  const [from, to = from] = entry.split('=')
  return [from, [module, to]]
})

export const LIBRARY_VALUES = new Map([
  ...table(CORE, 'computed shallowRef=signal ref=signal isRef=isSignal'),
  ...table('@core/reactivity', 'watch watchEffect toValue unref=toValue reactive=reactiveState shallowReactive=reactiveState toRaw markRaw refDebounced=debouncedSignal watchDebounced toRef triggerRef customRef effectScope getCurrentScope'),
  ...table('@core/lifecycle', 'onMounted onUnmounted=onDestroy onBeforeUnmount=onDestroy onScopeDispose=onDestroy tryOnScopeDispose=onDestroy tryOnMounted=onMounted nextTick=nextRender onBeforeMount onUpdated onActivated onDeactivated'),
  ...table('@core/context', 'provide=provideContext inject=injectContext'),
  ...table('@core/app-context', 'defineNuxtPlugin=definePlugin onNuxtReady=onAppReady reloadNuxtApp=reloadApp clearNuxtState=clearState useNuxtApp=useApp tryUseNuxtApp=tryUseApp callOnce useState useHydration'),
  ...table('@core/preview-mode', 'usePreviewMode'),
  ...table('@core/async-data', 'useAsyncData useLazyAsyncData useFetch useLazyFetch createUseFetch useNuxtData refreshNuxtData clearNuxtData'),
  ...table('@core/http', '$fetch useRequestFetch'),
  ...table('@core/cookie', 'useCookie refreshCookie'),
  ...table('@core/request', 'useRequestEvent useRequestHeaders useRequestHeader useRequestURL setResponseStatus useResponseHeader'),
  ...table('@core/error', 'createError showError clearError useError isNuxtError=isAppError'),
  ...table('@core/error-capture', 'onErrorCaptured'),
  ...table('@core/runtime-config', 'useRuntimeConfig useSiteConfig'),
  ...table('@core/app-config', 'useAppConfig updateAppConfig'),
  ...table('@core/head', 'useHead useHeadSafe useSeoMeta useServerHead useServerSeoMeta useServerHeadSafe injectHead useRobotsRule'),
  ...table('@core/schema-org', 'useSchemaOrg createSitePathResolver defineAddress defineAggregateOffer defineAggregateRating defineArticle defineBreadcrumb defineComment defineEvent defineImage defineItemList defineListItem defineLocalBusiness defineOffer defineOpeningHours defineOrganization definePerson definePlace defineProduct defineQuestion defineReadAction defineReview defineSearchAction defineWebPage defineWebSite defineVideo'),
  ...table('@core/routing/navigation', 'navigateTo abortNavigation onBeforeRouteLeave onBeforeRouteUpdate defineNuxtRouteMiddleware=defineGuard addRouteMiddleware setPageLayout prefetchComponents preloadRouteComponents prefetchRoute useLoadingIndicator usePageLeave useLink isNavigationFailure'),
  ...table('@core/routing/router', 'useRoute useRouter'),
  ...table('@core/routing/route-announcer', 'useAnnouncer'),
  ...table('@core/i18n', 'useI18n useLocalePath useLocaleRoute useSwitchLocalePath useLocaleHead useRouteBaseName useSetI18nParams useCookieLocale'),
  ...table('@core/session', 'useUserSession'),
  ...table('@core/log', 'log parseError createLogger'),
  ...table('@core/store', 'defineStore storeToRefs usePinia'),
  ...table('@core/image', 'useImage'),
  ...table('@core/web-socket', 'useWebSocket'),
  ...table('@core/color-mode', 'useColorMode'),
  ...table('@core/scripts', 'useScript useScriptTriggerConsent useScriptGoogleAnalytics useScriptMetaPixel useScriptTikTokPixel useScriptClarity useScriptStripe useScriptEventPage useScriptTriggerElement useScriptGoogleTagManager'),
  ...table('@core/browser', 'useEventListener useMediaQuery useBreakpoints useLocalStorage useSessionStorage useStorage useDebounceFn useThrottleFn useIntervalFn useTimeoutFn useTimeout useElementSize useElementBounding useElementVisibility useResizeObserver useMutationObserver useIntersectionObserver useScroll useWindowScroll useWindowSize onClickOutside createSharedComposable createEventHook until useClipboard useShare usePreferredReducedMotion usePageLeaveBrowser useDocumentVisibility useActiveElement useFocusWithin useFocus useNow useTimestamp useOnline useNetwork useScrollLock useSwipe usePointerSwipe useFileDialog useTextareaAutosize useRafFn whenever useMounted useSupported onKeyStroke useMagicKeys useTitle useFullscreen useMouseInElement useWebNotification useEventBus refAutoReset provideSSRWidth usePreferredDark useVModel tryOnBeforeUnmount useSpeechSynthesis useSpeechRecognition useParentElement unrefElement useCurrentElement useWakeLock useDropZone useSortable useBroadcastChannel usePermission useGeolocation useEyeDropper useObjectUrl useIdle useMemoize breakpointsTailwind useTimeAgo useCountdown useScriptTag useUrlSearchParams'),
  ...table('@core/share', 'useShareLinks useFallbackTitle useBreadcrumbItems'),
  ...table('@core/id', 'useId'),
  ...table('@core/lazy-component', 'defineAsyncComponent=asyncComponent hydrateOnIdle hydrateOnVisible hydrateOnInteraction hydrateOnMediaQuery hydrateNever'),
  ...table('@ui', 'useToast useOverlay defineShortcuts extractShortcuts useFormField useFileUpload useKbd useScrollspy useLocale defineLocale extendLocale'),
])

export const LIBRARY_TYPES = new Map([
  ...table('@core/context', 'InjectionKey=ContextKey'),
  ...table('@core/lazy-component', 'AsyncComponentLoader=ComponentLoader AsyncComponentOptions=LazyComponentOptions'),
  ...table('@core/error', 'H3Error=AppError'),
  ...table('@core/web-socket', 'UseWebSocketReturn'),
  ...table('@ui', 'FormSubmitEvent FormErrorEvent FormError FormErrorWithId FormSchema FormProps FormSlots AuthFormField AuthFormProps TableColumn NavigationMenuItem DropdownMenuItem ContextMenuItem AccordionItem StepperItem TabsItem SelectItem SelectMenuItem InputMenuItem BreadcrumbItem CommandPaletteItem CommandPaletteGroup RadioGroupItem CheckboxGroupItem TreeItem TimelineItem CarouselProps ToastProps Toast PopoverProps ModalProps SlideoverProps DrawerProps InputProps SelectProps LinkProps TooltipProps ContentTocLink EditorToolbarItem ButtonProps=ButtonOptions BadgeProps=BadgeOptions AvatarProps=AvatarOptions ChipProps=ChipOptions FileUploadProps ProgressProps PricingPlanProps PageCardProps ColorPickerProps'),
  ...table(CORE, 'Ref=WritableSignal ShallowRef=WritableSignal WritableComputedRef=WritableSignal ModelRef=WritableSignal ComputedRef=Signal Component=Type'),
  ...table('@core/reactivity', 'MaybeRef=MaybeSignal MaybeRefOrGetter=MaybeSignal WatchStopHandle=StopWatch WatchHandle=StopWatch WatchSource'),
  ...table('@core/app-context', 'NuxtApp=App RuntimeNuxtHooks=AppHooks'),
  ...table('@core/async-data', 'AsyncData AsyncDataRequestStatus UseFetchOptions AsyncDataOptions NuxtError=AppError'),
  ...table('@core/http', '$Fetch FetchOptions FetchContext FetchError IFetchError=FetchError FetchResponse'),
  ...table('@core/request', 'H3Event=RequestEvent'),
  ...table('@core/routing/route-location', 'RouteLocationRaw RouteLocationNormalized=RouteLocation RouteLocationNormalizedLoaded=RouteLocation RouteLocationNormalizedGeneric=RouteLocation RouteLocationNormalizedLoadedGeneric=RouteLocation RouteLocationAsRelativeGeneric=RouteLocationObject RouteLocationAsPathGeneric=RouteLocationObject LocationQuery LocationQueryValue LocationQueryRaw=RouteQueryInput RouteLocationNamedI18n=RouteLocationRaw RouteMapI18n RouteMap RouteNamedMapI18n RouteNamedMap PageMeta=RouteMeta RouteMeta RouteRecordName'),
  ...table('@core/i18n', 'Composer=I18n ComposerTranslation=Translate VueI18n=I18n LocaleObject'),
  ...table('@core/session', 'UserSession User UserSessionComposable'),
  ...table('@core/image', 'ImageModifiers'),
  ...table('@core/head', 'UseHeadInput UseSeoMetaInput Link=HeadLink Meta=HeadMeta Script=HeadScript'),
])

/** Vue-only names that must not survive; a file that still uses one after conversion is reported for porting by hand. */
export const VUE_ONLY = new Set('h defineComponent resolveComponent createReusableTemplate getCurrentInstance cloneVNode mergeProps Fragment Comment Text VNode VNodeChild VNodeArrayChildren useSlots useAttrs onServerPrefetch withDirectives toRefs'.split(' '))

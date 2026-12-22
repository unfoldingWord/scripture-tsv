import React, {
  ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { Box, Divider, IconButton, Paper, Portal, Typography } from '@mui/material'
import { Close as CloseIcon } from '@mui/icons-material'

export interface DialogPosition {
  x: number
  y: number
}

export interface DialogSize {
  width: number
  height?: number
}

/** position and size of a dialog; height is undefined until the user resizes it */
export interface DialogBounds extends DialogPosition, DialogSize {}

export interface ModelessDialogProps {
  title?: ReactNode
  open: boolean
  onClose: () => void
  /** the dialog body */
  children?: ReactNode
  /** content of the bottom button row; omitted if not given */
  actions?: ReactNode
  style?: React.CSSProperties
  /** top-left position in px; defaults to horizontally centered near the top */
  initialPosition?: DialogPosition
  /** initial size in px; height defaults to fitting the content */
  initialSize?: DialogSize
  /** called after the user moves (on drag end) or resizes (debounced) the dialog */
  onBoundsChange?: (bounds: DialogBounds) => void
  /** z-index of the dialog; defaults to the MUI modal z-index */
  zIndex?: number
  /** prefix for the ids of the title and body, used for aria labels */
  idPrefix?: string
}

export const MIN_WIDTH = 400
export const MIN_HEIGHT = 250
const TOP_OFFSET = 80
/** keep at least this much of the title bar on screen */
const VISIBLE_MARGIN = 60
const RESIZE_DEBOUNCE_MS = 300
const DEFAULT_SIZE: DialogSize = { width: 600 }

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max)
}

function getMaxHeight() {
  return window.innerHeight - TOP_OFFSET / 2
}

/** keep a size within the min size and the current window */
export function clampSize(size: DialogSize): DialogSize {
  const width = clamp(size.width, MIN_WIDTH, Math.max(MIN_WIDTH, window.innerWidth))
  const height =
    size.height === undefined
      ? undefined
      : clamp(size.height, MIN_HEIGHT, Math.max(MIN_HEIGHT, getMaxHeight()))
  return { width, height }
}

/** keep a position so that enough of the title bar stays on screen */
export function clampPosition(position: DialogPosition, width: number): DialogPosition {
  return {
    x: clamp(position.x, VISIBLE_MARGIN - width, window.innerWidth - VISIBLE_MARGIN),
    y: clamp(position.y, 0, window.innerHeight - VISIBLE_MARGIN),
  }
}

function getDefaultPosition(width: number): DialogPosition {
  return { x: Math.max(0, (window.innerWidth - width) / 2), y: TOP_OFFSET }
}

function getStartBounds(
  initialPosition: DialogPosition | undefined,
  initialSize: DialogSize
): DialogBounds {
  const size = clampSize(initialSize)
  const position = initialPosition
    ? clampPosition(initialPosition, size.width)
    : getDefaultPosition(size.width)
  return { ...position, ...size }
}

/** parse an inline style length such as "512px"; undefined if not set */
function parsePx(value: string): number | undefined {
  const number = parseFloat(value)
  return Number.isFinite(number) ? Math.round(number) : undefined
}

/**
 * A modeless dialog: no backdrop, no focus trap and no scroll lock, so the
 * rest of the app stays visible and usable. It can be dragged by its title bar
 * and resized from its bottom-right corner. Pass onBoundsChange and feed the
 * reported bounds back as initialPosition/initialSize to make it remember where
 * it was; restored bounds are kept on screen if the window got smaller.
 */
const ModelessDialog: React.FC<ModelessDialogProps> = ({
  title,
  open,
  onClose,
  children,
  actions,
  style = {},
  initialPosition,
  initialSize = DEFAULT_SIZE,
  onBoundsChange,
  zIndex,
  idPrefix = 'modeless-dialog',
}) => {
  const paperRef = useRef<HTMLDivElement>(null)
  const dragOffset = useRef<DialogPosition | null>(null)
  const [startBounds, setStartBounds] = useState<DialogBounds>(() =>
    getStartBounds(initialPosition, initialSize)
  )
  const [position, setPosition] = useState<DialogPosition>(startBounds)
  // latest values, for the event handlers
  const positionRef = useRef<DialogPosition>(position)
  positionRef.current = position
  const sizeRef = useRef<DialogSize>(startBounds)
  const onBoundsChangeRef = useRef(onBoundsChange)
  onBoundsChangeRef.current = onBoundsChange

  // start from the initial bounds each time the dialog opens
  useLayoutEffect(() => {
    if (open) {
      const bounds = getStartBounds(initialPosition, initialSize)
      setStartBounds(bounds)
      setPosition(bounds)
      positionRef.current = bounds
      sizeRef.current = { width: bounds.width, height: bounds.height }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const reportBounds = useCallback(() => {
    onBoundsChangeRef.current?.({ ...positionRef.current, ...sizeRef.current })
  }, [])

  // The starting size is set through `sx` (a CSS class), and CSS `resize: both`
  // writes the inline width/height only when the user resizes. So report only
  // when the inline size changes, not when the content changes the height.
  useEffect(() => {
    const paper = paperRef.current
    if (!open || !paper || typeof ResizeObserver === 'undefined') {
      return
    }
    let timer: ReturnType<typeof setTimeout> | undefined
    const observer = new ResizeObserver(() => {
      const width = parsePx(paper.style.width) ?? sizeRef.current.width
      const height = parsePx(paper.style.height) ?? sizeRef.current.height
      if (width === sizeRef.current.width && height === sizeRef.current.height) {
        return
      }
      sizeRef.current = { width, height }
      clearTimeout(timer)
      timer = setTimeout(() => {
        timer = undefined
        reportBounds()
      }, RESIZE_DEBOUNCE_MS)
    })
    observer.observe(paper)
    return () => {
      observer.disconnect()
      if (timer) {
        // don't lose a resize made just before closing
        clearTimeout(timer)
        reportBounds()
      }
    }
  }, [open, reportBounds])

  const onPointerMove = useCallback((e: PointerEvent) => {
    if (!dragOffset.current) {
      return
    }
    const width = paperRef.current?.offsetWidth || MIN_WIDTH
    setPosition(
      clampPosition(
        { x: e.clientX - dragOffset.current.x, y: e.clientY - dragOffset.current.y },
        width
      )
    )
  }, [])

  const onPointerUp = useCallback(() => {
    const wasDragging = !!dragOffset.current
    dragOffset.current = null
    document.body.style.userSelect = ''
    window.removeEventListener('pointermove', onPointerMove)
    window.removeEventListener('pointerup', onPointerUp)
    if (wasDragging) {
      reportBounds()
    }
  }, [onPointerMove, reportBounds])

  // clean up listeners on unmount
  useEffect(
    () => () => {
      dragOffset.current = null
      document.body.style.userSelect = ''
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
    },
    [onPointerMove, onPointerUp]
  )

  const onTitlePointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest('button')) {
      return
    }
    e.preventDefault()
    dragOffset.current = { x: e.clientX - position.x, y: e.clientY - position.y }
    document.body.style.userSelect = 'none'
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape' && !e.defaultPrevented) {
      // let open Autocomplete popups handle Escape first. Stopping here also
      // keeps a dialog opened from inside this one from closing both.
      e.stopPropagation()
      onClose()
    }
  }

  if (!open) {
    return null
  }

  const titleId = `${idPrefix}-title`
  const bodyId = `${idPrefix}-description`

  return (
    <Portal>
      <Paper
        ref={paperRef}
        role="dialog"
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        elevation={8}
        onKeyDown={onKeyDown}
        style={{ left: position.x, top: position.y }}
        sx={{
          position: 'fixed',
          zIndex: zIndex ?? (theme => theme.zIndex.modal),
          width: startBounds.width,
          height: startBounds.height,
          minWidth: MIN_WIDTH,
          minHeight: MIN_HEIGHT,
          maxWidth: '100vw',
          maxHeight: `calc(100vh - ${TOP_OFFSET / 2}px)`,
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          resize: 'both',
          ...style,
        }}
      >
        <Box
          id={titleId}
          className="draggable-dialog-title"
          onPointerDown={onTitlePointerDown}
          sx={{
            display: 'flex',
            alignItems: 'center',
            px: 3,
            py: 1.5,
            cursor: 'move',
            userSelect: 'none',
            touchAction: 'none',
            flexShrink: 0,
          }}
        >
          <Typography variant="h6" component="h2" sx={{ flex: 1 }}>
            {title}
          </Typography>
          <IconButton aria-label="close" size="small" onClick={onClose}>
            <CloseIcon fontSize="small" />
          </IconButton>
        </Box>
        <Divider />
        <Box id={bodyId} sx={{ flex: 1, overflowY: 'auto', px: 3, pb: 1 }}>
          {children}
        </Box>
        {actions && (
          <Box
            sx={{
              display: 'flex',
              justifyContent: 'flex-end',
              gap: 1,
              p: 1,
              pr: 3,
              flexShrink: 0,
            }}
          >
            {actions}
          </Box>
        )}
      </Paper>
    </Portal>
  )
}

export default ModelessDialog

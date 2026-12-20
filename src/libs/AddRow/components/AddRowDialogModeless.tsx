import React, {
  ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import {
  Box,
  Button,
  Divider,
  IconButton,
  Paper,
  Portal,
  Typography,
} from '@mui/material'
import { Close as CloseIcon } from '@mui/icons-material'

interface Position {
  x: number
  y: number
}

interface Size {
  width: number
  height?: number
}

interface AddRowDialogModelessProps {
  title?: string
  open: boolean
  onClose: () => void
  onSubmit: () => void
  tsvForm: ReactNode
  style?: React.CSSProperties
  /** top-left position in px; defaults to horizontally centered near the top */
  initialPosition?: Position
  /** initial size in px; height defaults to fitting the content */
  initialSize?: Size
  /** z-index of the dialog; defaults to the MUI modal z-index */
  zIndex?: number
}

const MIN_WIDTH = 400
const MIN_HEIGHT = 250
const TOP_OFFSET = 80
/** keep at least this much of the title bar on screen while dragging */
const VISIBLE_MARGIN = 60

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max)
}

function getDefaultPosition(width: number): Position {
  const x = Math.max(0, (window.innerWidth - width) / 2)
  return { x, y: TOP_OFFSET }
}

/**
 * A modeless version of AddRowDialog: no backdrop, no focus trap and no
 * scroll lock, so the rest of the app stays visible and usable (for example,
 * to copy text from a scripture pane and paste it into the form). The dialog
 * can be dragged by its title bar and resized from its bottom-right corner.
 */
const AddRowDialogModeless: React.FC<AddRowDialogModelessProps> = ({
  title = 'Add Row',
  open,
  onClose,
  onSubmit,
  tsvForm,
  style = {},
  initialPosition,
  initialSize = { width: 600 },
  zIndex,
}) => {
  const paperRef = useRef<HTMLDivElement>(null)
  const dragOffset = useRef<Position | null>(null)
  const [position, setPosition] = useState<Position>(
    () => initialPosition || getDefaultPosition(initialSize.width)
  )

  // reset to the initial position each time the dialog opens
  useLayoutEffect(() => {
    if (open) {
      setPosition(initialPosition || getDefaultPosition(initialSize.width))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const onPointerMove = useCallback((e: PointerEvent) => {
    if (!dragOffset.current) {
      return
    }
    const width = paperRef.current?.offsetWidth || MIN_WIDTH
    const x = clamp(
      e.clientX - dragOffset.current.x,
      VISIBLE_MARGIN - width,
      window.innerWidth - VISIBLE_MARGIN
    )
    const y = clamp(
      e.clientY - dragOffset.current.y,
      0,
      window.innerHeight - VISIBLE_MARGIN
    )
    setPosition({ x, y })
  }, [])

  const onPointerUp = useCallback(() => {
    dragOffset.current = null
    document.body.style.userSelect = ''
    window.removeEventListener('pointermove', onPointerMove)
    window.removeEventListener('pointerup', onPointerUp)
  }, [onPointerMove])

  useEffect(() => onPointerUp, [onPointerUp]) // clean up listeners on unmount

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
      // let open Autocomplete popups handle Escape first
      e.stopPropagation()
      onClose()
    }
  }

  if (!open) {
    return null
  }

  return (
    <Portal>
      <Paper
        ref={paperRef}
        role="dialog"
        aria-labelledby="add-tsv-dialog-title"
        aria-describedby="add-tsv-dialog-description"
        elevation={8}
        onKeyDown={onKeyDown}
        style={{ left: position.x, top: position.y }}
        sx={{
          position: 'fixed',
          zIndex: zIndex ?? ((theme) => theme.zIndex.modal),
          width: initialSize.width,
          height: initialSize.height,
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
          id="add-tsv-dialog-title"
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
        <Box
          id="add-tsv-dialog-description"
          sx={{ flex: 1, overflowY: 'auto', px: 3, pb: 1 }}
        >
          {tsvForm}
        </Box>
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
          <Button onClick={onClose} color="error">
            Cancel
          </Button>
          <Button onClick={onSubmit} color="primary">
            Add
          </Button>
        </Box>
      </Paper>
    </Portal>
  )
}

export default AddRowDialogModeless

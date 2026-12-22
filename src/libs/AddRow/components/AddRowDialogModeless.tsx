import React, { ReactNode } from 'react'
import { Button } from '@mui/material'
import ModelessDialog, {
  DialogBounds,
  DialogPosition,
  DialogSize,
} from '../../ModelessDialog/ModelessDialog'

interface AddRowDialogModelessProps {
  title?: string
  open: boolean
  onClose: () => void
  onSubmit: () => void
  tsvForm: ReactNode
  style?: React.CSSProperties
  /** top-left position in px; defaults to horizontally centered near the top */
  initialPosition?: DialogPosition
  /** initial size in px; height defaults to fitting the content */
  initialSize?: DialogSize
  /** called after the user moves or resizes the dialog, so the bounds can be saved */
  onBoundsChange?: (bounds: DialogBounds) => void
  /** z-index of the dialog; defaults to the MUI modal z-index */
  zIndex?: number
}

/**
 * A modeless version of AddRowDialog: no backdrop, no focus trap and no
 * scroll lock, so the rest of the app stays visible and usable (for example,
 * to copy text from a scripture pane and paste it into the form). The dialog
 * can be dragged by its title bar and resized from its bottom-right corner.
 * Save the bounds passed to onBoundsChange and pass them back as
 * initialPosition/initialSize to reopen it where the user left it.
 */
const AddRowDialogModeless: React.FC<AddRowDialogModelessProps> = ({
  title = 'Add Row',
  open,
  onClose,
  onSubmit,
  tsvForm,
  style,
  initialPosition,
  initialSize,
  onBoundsChange,
  zIndex,
}) => (
  <ModelessDialog
    title={title}
    open={open}
    onClose={onClose}
    style={style}
    initialPosition={initialPosition}
    initialSize={initialSize}
    onBoundsChange={onBoundsChange}
    zIndex={zIndex}
    idPrefix="add-tsv-dialog"
    actions={
      <>
        <Button onClick={onClose} color="error">
          Cancel
        </Button>
        <Button onClick={onSubmit} color="primary">
          Add
        </Button>
      </>
    }
  >
    {tsvForm}
  </ModelessDialog>
)

export default AddRowDialogModeless

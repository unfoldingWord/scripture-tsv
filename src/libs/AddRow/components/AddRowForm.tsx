import React, { ReactNode } from 'react'
import { TextField, Autocomplete, Box } from '@mui/material'
import { TSVRow } from '../../../types/TsvTypes'

interface AddRowFormProps {
  newRow: TSVRow
  changeRowValue: (columnName: string, newValue: string) => void
  columnsFilterOptions: { [column: string]: string[] }
  /** optional content (such as a button) shown next to the field of a column */
  fieldAdornments?: { [column: string]: ReactNode }
}

const AddRowForm: React.FC<AddRowFormProps> = ({
  newRow,
  changeRowValue,
  columnsFilterOptions,
  fieldAdornments,
}) => {
  const renderedRowInputs = Object.entries(newRow).map(
    ([columnName, value]) => {
      const shouldUseAutocomplete = columnsFilterOptions[columnName]?.length > 0

      const field = shouldUseAutocomplete ? (
        <Autocomplete
          key={columnName}
          options={columnsFilterOptions[columnName]}
          value={value}
          onChange={(event, newValue) => {
            changeRowValue(columnName, newValue ?? '')
          }}
          onInputChange={(event, newValue) => {
            changeRowValue(columnName, newValue)
          }}
          renderInput={params => (
            <TextField {...params} label={columnName} margin="normal" />
          )}
          freeSolo
          sx={{ flex: 1 }}
        />
      ) : (
        // controlled, so values set from outside the field (for example by
        // a field adornment) show up in it
        <TextField
          key={columnName}
          value={value ?? ''}
          label={columnName}
          margin="normal"
          onChange={event => changeRowValue(columnName, event.target.value)}
          fullWidth
        />
      )

      const adornment = fieldAdornments?.[columnName]
      if (!adornment) {
        return field
      }

      return (
        <Box key={columnName} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          {field}
          {adornment}
        </Box>
      )
    }
  )

  return <>{renderedRowInputs}</>
}

export default AddRowForm

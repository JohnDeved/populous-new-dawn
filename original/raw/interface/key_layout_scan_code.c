#include "../original.h"

// 00401a90
/* Find the scan code of the key that gives a character. The original asks lists that it makes
   from the same table at its start */
int __attribute__((thiscall)) key_layout_scan_code(void *lists, byte character)
{
  int found = 0;
  for (T_key_character *row = key_layouts[key_layout]; row->scan_code; row++)
    if (row->character == character && (!found || row->scan_code < found)) found = row->scan_code;
  return found;
}

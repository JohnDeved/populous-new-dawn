#include "../original.h"

// 0049a5f0
/* Read data/mwsearch.dat, the table of cell rings used by cell searches */

void load_ring_search_table(void)

{
  undefined1 local_4 [4];

  reset_global_palettes_4a3200();
  no_file_message();
  file_name_validation(global_string_buffer,s_data_MWSEARCH_DAT_005ca880);
  read_file_to_mem(global_string_buffer,ring_search_table,0x2080,local_4);
  return;
}

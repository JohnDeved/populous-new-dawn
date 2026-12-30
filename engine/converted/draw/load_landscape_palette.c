#include "../original.h"

// 00429c20
/* Load the landscape's 256 colour palette and keep a copy of colours 112 to 127 */

void load_landscape_palette(void)

{
  undefined1 local_4 [4];

  reset_global_palettes_4a3200();
  no_file_message();
  file_name_validation(global_string_buffer,&pal0_filename_template);
  read_file_to_mem(global_string_buffer,pal0_mem,0x400,local_4);
  set_pal0_mem_2();
  return;
}

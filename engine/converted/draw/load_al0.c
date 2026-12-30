#include "../original.h"

// 004107f0
/* Load the table of tints and glass. The original could also make the file, but every land has one */

void load_al0(uint32_t *palette)

{
  file_name_validation(global_string_buffer, &al0_filename_template);
  read_file_to_mem(global_string_buffer, al0_mem, sizeof al0_mem, 0);
  set_cliff_palette();
}

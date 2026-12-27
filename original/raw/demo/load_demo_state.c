#include "demo.h"

// 004b28d0
/* Load the state block of a recorded demo and open its order file */
int load_demo_state(int number)
{
  char folder[272], path[272], version_path[272];

  close_demo_orders();
  get_global_file_path(folder, "RDDATA", 0);
  _sprintf(path, "%s\\RD%03dgp.dat", folder, number);
  file_name_validation(global_string_buffer, path);
  if (open_file(&demo_order_file, global_string_buffer, FOR_READING)) return 0;
  demo_flags |= 0x200;
  read_demo_record(demo_order_file, &demo_next_order);
  _sprintf(path, "%s\\RD%03dgm.dat", folder, number);
  _sprintf(version_path, "%s\\RD%03dgm.ver", folder, number);
  close_info_panels();
  if (!read_state_file(path, version_path, 0x6b)) return 0;
  restore_state();
  clear_outcome();
  clear_demo_view();
  return 1;
}

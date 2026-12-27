#include "demo.h"

// 004b2d20
/* Open the camera file of a recorded demo */
int open_demo_camera(int number)
{
  char folder[272], path[272];

  get_global_file_path(folder, "RDDATA", 0);
  _sprintf(path, "%s\\RD%03dcp.dat", folder, number);
  close_demo_camera();
  file_name_validation(global_string_buffer, path);
  if (open_file(&demo_camera_file, global_string_buffer, FOR_READING)) return 0;
  demo_flags |= 0x800;
  read_demo_record(demo_camera_file, &demo_next_camera);
  clear_demo_view();
  return 1;
}

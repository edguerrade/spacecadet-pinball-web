# Pure C++ unit tests (no SDL needed).
foreach(name frame_scheduler layout msg_font_ext test_rand topdown_view)
    add_executable(${name}_test ${name}_test.cpp)
    target_include_directories(${name}_test PRIVATE ${CMAKE_SOURCE_DIR}/SpaceCadetPinball)
    target_compile_options(${name}_test PRIVATE -UNDEBUG)
    add_test(NAME ${name} COMMAND ${name}_test)
endforeach()

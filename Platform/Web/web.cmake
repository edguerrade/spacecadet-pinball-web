# Emscripten (WebAssembly) build settings for the web port.
set(SCP_WEB_SDL_FLAGS "-sUSE_SDL=2" "-sUSE_SDL_MIXER=2" "-sSDL2_MIXER_FORMATS=[\"mid\"]")
add_compile_options(${SCP_WEB_SDL_FLAGS})

set(WEB_SOURCE_FILES
        ${CMAKE_CURRENT_LIST_DIR}/web_bridge.cpp
        ${CMAKE_CURRENT_LIST_DIR}/web_bridge.h
)
include_directories(${CMAKE_CURRENT_LIST_DIR} ${CMAKE_CURRENT_LIST_DIR}/../../SpaceCadetPinball)

function(scp_configure_web_target target)
    target_link_options(${target} PRIVATE
            ${SCP_WEB_SDL_FLAGS}
            "-sALLOW_MEMORY_GROWTH=1"
            "-lidbfs.js"
            "-sMODULARIZE=1"
            "-sEXPORT_ES6=1"
            "-sEXPORT_NAME=createPinball"
            "-sINVOKE_RUN=0"
            "-sEXIT_RUNTIME=0"
            "-sENVIRONMENT=web"
            "-sEXPORTED_RUNTIME_METHODS=[\"callMain\",\"FS\",\"IDBFS\",\"ccall\",\"cwrap\",\"UTF8ToString\",\"addRunDependency\",\"removeRunDependency\"]"
            "-sEXPORTED_FUNCTIONS=[\"_main\"]"
            "$<$<CONFIG:Release>:-O3>"
    )
    set_target_properties(${target} PROPERTIES SUFFIX ".js")
endfunction()

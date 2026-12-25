Pod::Spec.new do |s|
  s.name           = 'CloudBackup'
  s.version        = '1.0.0'
  s.summary        = 'Keeps a copy of Do It data in your own iCloud Drive'
  s.description    = 'Keeps a copy of Do It data in your own iCloud Drive'
  s.author         = ''
  s.homepage       = 'https://docs.expo.dev/modules/'
  s.platforms      = {
    :ios => '16.4'
  }
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  # Swift/Objective-C compatibility
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
  }

  s.source_files = "**/*.{h,m,mm,swift,hpp,cpp}"
end

package com.ipa.englishlearningapi.dto;

import lombok.AllArgsConstructor;
import lombok.Data;

@Data
@AllArgsConstructor
public class VocabularyResponse {

    private String word;

    private String ipa;

    private String meaning;

    private String example;

    private String exampleVN;
}